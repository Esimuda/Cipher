import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { createInputCommitment, fromHex } from '@cipher/crypto';
import { requireAuth } from '../plugins/auth-guard.js';

const createVaultBody = z.object({
  name: z.string().min(1).max(120),
});

const uploadBody = z.object({
  filename: z.string().min(1).max(240),
  mimeType: z.enum([
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
  ]),
  /** Base64 ciphertext (AES-GCM ciphertext||tag). */
  ciphertextBase64: z.string().min(1),
  commitment: z.string().regex(/^[0-9a-fA-F]{64}$/),
  ivHex: z.string().regex(/^[0-9a-fA-F]{24}$/),
  saltHex: z.string().regex(/^[0-9a-fA-F]{32}$/),
  wrappedKeyHex: z.string().regex(/^[0-9a-fA-F]+$/),
});

export const vaultRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', requireAuth);

  app.post('/v1/vaults', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized' });
    const parsed = createVaultBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'invalid_request', details: parsed.error.flatten() });
    }
    try {
      const vault = await app.vaultService.createVault(request.auth.subjectId, parsed.data.name);
      return { vault };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const status = message.includes('vault_quota') ? 429 : 400;
      return reply.status(status).send({ error: status === 429 ? 'vault_quota' : 'create_failed', message });
    }
  });

  app.get('/v1/vaults', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized' });
    const vaults = await app.vaultService.listVaults(request.auth.subjectId);
    return { vaults };
  });

  app.get('/v1/vaults/:vaultId', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized' });
    const params = z.object({ vaultId: z.string().min(1) }).safeParse(request.params);
    if (!params.success) {
      return reply.status(400).send({ error: 'invalid_request', details: params.error.flatten() });
    }
    const vault = await app.vaultService.getVault(params.data.vaultId, request.auth.subjectId);
    if (!vault) return reply.status(404).send({ error: 'not_found' });
    const documents = await app.vaultService.listDocuments(vault.id, request.auth.subjectId);
    return { vault, documents };
  });

  app.post('/v1/vaults/:vaultId/documents', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized' });
    const params = z.object({ vaultId: z.string().min(1) }).safeParse(request.params);
    const parsed = uploadBody.safeParse(request.body);
    if (!params.success || !parsed.success) {
      return reply.status(400).send({
        error: 'invalid_request',
        details: {
          params: params.success ? undefined : params.error.flatten(),
          body: parsed.success ? undefined : parsed.error.flatten(),
        },
      });
    }

    const ciphertext = new Uint8Array(Buffer.from(parsed.data.ciphertextBase64, 'base64'));
    const salt = fromHex(parsed.data.saltHex);
    const expected = createInputCommitment({ ciphertext, salt });
    if (expected !== parsed.data.commitment.toLowerCase()) {
      return reply.status(400).send({
        error: 'commitment_mismatch',
        message: 'Commitment does not match ciphertext and salt',
      });
    }

    try {
      const document = await app.vaultService.uploadEncryptedDocument({
        vaultId: params.data.vaultId,
        ownerId: request.auth.subjectId,
        filename: parsed.data.filename,
        mimeType: parsed.data.mimeType,
        ciphertext,
        commitment: parsed.data.commitment,
        ivHex: parsed.data.ivHex,
        saltHex: parsed.data.saltHex,
        wrappedKeyHex: parsed.data.wrappedKeyHex,
      });
      return {
      document: {
        id: document.id,
        vaultId: document.vaultId,
        filename: document.filename,
        mimeType: document.mimeType,
        byteSize: document.byteSize,
        commitment: document.commitment,
        createdAt: document.createdAt,
      },
      flare: {
        binding: 'documentCommitment can be attached to DOC/* FCC instructions without exposing plaintext on the API disk.',
      },
    };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const status = message.includes('document_quota') || message.includes('vault_quota') ? 429 : 400;
      return reply.status(status).send({
        error: status === 429 ? 'document_quota' : 'upload_failed',
        message,
      });
    }
  });

  app.get('/v1/vaults/:vaultId/documents/:documentId/ciphertext', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized' });
    const params = z
      .object({ vaultId: z.string().min(1), documentId: z.string().min(1) })
      .safeParse(request.params);
    if (!params.success) {
      return reply.status(400).send({ error: 'invalid_request', details: params.error.flatten() });
    }
    const doc = await app.vaultService.getDocument(params.data.documentId, request.auth.subjectId);
    if (!doc || doc.vaultId !== params.data.vaultId) {
      return reply.status(404).send({ error: 'not_found' });
    }
    try {
      const ciphertext = await app.vaultService.getCiphertext(doc.id, request.auth.subjectId);
      return {
        document: {
          id: doc.id,
          filename: doc.filename,
          mimeType: doc.mimeType,
          commitment: doc.commitment,
          ivHex: doc.ivHex,
          saltHex: doc.saltHex,
          wrappedKeyHex: doc.wrappedKeyHex,
          blobRef: doc.blobRef,
        },
        ciphertextBase64: Buffer.from(ciphertext).toString('base64'),
        trust: {
          plaintextToApi: false,
          note: 'Ciphertext + wrap metadata only. Client unwraps DEK locally, then seals analysis payload for TEE (ADR 0011).',
        },
      };
    } catch (error) {
      return reply.status(404).send({
        error: 'blob_missing',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.delete('/v1/vaults/:vaultId/documents/:documentId', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized' });
    const params = z
      .object({ vaultId: z.string().min(1), documentId: z.string().min(1) })
      .safeParse(request.params);
    if (!params.success) {
      return reply.status(400).send({ error: 'invalid_request', details: params.error.flatten() });
    }
    const doc = await app.vaultService.getDocument(params.data.documentId, request.auth.subjectId);
    if (!doc || doc.vaultId !== params.data.vaultId) {
      return reply.status(404).send({ error: 'not_found' });
    }
    try {
      await app.vaultService.deleteDocument(doc.id, request.auth.subjectId);
      return reply.status(204).send();
    } catch (error) {
      return reply.status(400).send({
        error: 'delete_failed',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.delete('/v1/vaults/:vaultId', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized' });
    const params = z.object({ vaultId: z.string().min(1) }).safeParse(request.params);
    if (!params.success) {
      return reply.status(400).send({ error: 'invalid_request', details: params.error.flatten() });
    }
    const vault = await app.vaultService.getVault(params.data.vaultId, request.auth.subjectId);
    if (!vault) return reply.status(404).send({ error: 'not_found' });
    try {
      await app.vaultService.deleteVault(params.data.vaultId, request.auth.subjectId);
      return reply.status(204).send();
    } catch (error) {
      return reply.status(400).send({
        error: 'delete_failed',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });
};
