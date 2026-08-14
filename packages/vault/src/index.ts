import path from 'node:path';
import type { PrismaClient } from '@cipher/db';
import { createBlobStore, type BlobStore, type BlobStoreEnv } from './blob-store.js';

export type { BlobStore, BlobStoreEnv };
export { LocalBlobStore, S3BlobStore, createBlobStore } from './blob-store.js';

export interface VaultRecord {
  id: string;
  ownerId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  documentCount?: number;
}

export interface DocumentRecord {
  id: string;
  vaultId: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  blobRef: string;
  commitment: string;
  ivHex: string;
  saltHex: string;
  wrappedKeyHex: string;
  createdAt: string;
  updatedAt: string;
}

export interface VaultQuotas {
  maxVaultsPerUser: number;
  maxDocumentsPerVault: number;
  maxDocumentBytes: number;
}

export const DEFAULT_VAULT_QUOTAS: VaultQuotas = {
  maxVaultsPerUser: 10,
  maxDocumentsPerVault: 50,
  maxDocumentBytes: 5 * 1024 * 1024,
};

const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

export function isAllowedDocumentMime(mimeType: string): boolean {
  return ALLOWED_MIME.has(mimeType);
}

function mapVault(row: {
  id: string;
  ownerId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  _count?: { documents: number };
}): VaultRecord {
  return {
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    documentCount: row._count?.documents,
  };
}

function mapDocument(row: {
  id: string;
  vaultId: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  blobRef: string;
  commitment: string;
  ivHex: string;
  saltHex: string;
  wrappedKeyHex: string;
  createdAt: Date;
  updatedAt: Date;
}): DocumentRecord {
  return {
    id: row.id,
    vaultId: row.vaultId,
    filename: row.filename,
    mimeType: row.mimeType,
    byteSize: row.byteSize,
    blobRef: row.blobRef,
    commitment: row.commitment,
    ivHex: row.ivHex,
    saltHex: row.saltHex,
    wrappedKeyHex: row.wrappedKeyHex,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class VaultService {
  constructor(
    private readonly db: PrismaClient,
    private readonly blobs: BlobStore,
    private readonly quotas: VaultQuotas = DEFAULT_VAULT_QUOTAS,
  ) {}

  static fromEnv(db: PrismaClient, env: BlobStoreEnv & Partial<VaultQuotas>): VaultService {
    return new VaultService(db, createBlobStore(env), {
      maxVaultsPerUser: env.maxVaultsPerUser ?? DEFAULT_VAULT_QUOTAS.maxVaultsPerUser,
      maxDocumentsPerVault: env.maxDocumentsPerVault ?? DEFAULT_VAULT_QUOTAS.maxDocumentsPerVault,
      maxDocumentBytes: env.maxDocumentBytes ?? DEFAULT_VAULT_QUOTAS.maxDocumentBytes,
    });
  }

  async createVault(ownerId: string, name: string): Promise<VaultRecord> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('vault name is required');
    const count = await this.db.vault.count({ where: { ownerId } });
    if (count >= this.quotas.maxVaultsPerUser) {
      throw new Error(`vault_quota: max ${this.quotas.maxVaultsPerUser} vaults per user`);
    }
    const row = await this.db.vault.create({
      data: { ownerId, name: trimmed },
      include: { _count: { select: { documents: true } } },
    });
    return mapVault(row);
  }

  async listVaults(ownerId: string): Promise<VaultRecord[]> {
    const rows = await this.db.vault.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { documents: true } } },
    });
    return rows.map(mapVault);
  }

  async getVault(vaultId: string, ownerId: string): Promise<VaultRecord | null> {
    const row = await this.db.vault.findFirst({
      where: { id: vaultId, ownerId },
      include: { _count: { select: { documents: true } } },
    });
    return row ? mapVault(row) : null;
  }

  async uploadEncryptedDocument(input: {
    vaultId: string;
    ownerId: string;
    filename: string;
    mimeType: string;
    ciphertext: Uint8Array;
    commitment: string;
    ivHex: string;
    saltHex: string;
    wrappedKeyHex: string;
  }): Promise<DocumentRecord> {
    const vault = await this.getVault(input.vaultId, input.ownerId);
    if (!vault) throw new Error('vault not found');
    if (!isAllowedDocumentMime(input.mimeType)) {
      throw new Error('only PDF, DOCX, and TXT uploads are supported');
    }
    if (input.ciphertext.byteLength === 0) throw new Error('ciphertext is empty');
    if (input.ciphertext.byteLength > this.quotas.maxDocumentBytes) {
      throw new Error(
        `document_quota: ciphertext exceeds ${this.quotas.maxDocumentBytes} bytes`,
      );
    }
    if (!/^[0-9a-f]{64}$/i.test(input.commitment)) {
      throw new Error('commitment must be 32-byte hex');
    }

    const docCount = await this.db.document.count({ where: { vaultId: input.vaultId } });
    if (docCount >= this.quotas.maxDocumentsPerVault) {
      throw new Error(
        `document_quota: max ${this.quotas.maxDocumentsPerVault} documents per vault`,
      );
    }

    const docId = `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const blobRef = await this.blobs.put(
      path.posix.join(input.ownerId, input.vaultId, `${docId}.bin`),
      input.ciphertext,
    );

    const row = await this.db.document.create({
      data: {
        vaultId: input.vaultId,
        filename: input.filename.trim() || 'document.txt',
        mimeType: input.mimeType,
        byteSize: input.ciphertext.byteLength,
        blobRef,
        commitment: input.commitment.toLowerCase(),
        ivHex: input.ivHex.toLowerCase(),
        saltHex: input.saltHex.toLowerCase(),
        wrappedKeyHex: input.wrappedKeyHex.toLowerCase(),
      },
    });
    return mapDocument(row);
  }

  async listDocuments(vaultId: string, ownerId: string): Promise<DocumentRecord[]> {
    const vault = await this.getVault(vaultId, ownerId);
    if (!vault) throw new Error('vault not found');
    const rows = await this.db.document.findMany({
      where: { vaultId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapDocument);
  }

  async getDocument(documentId: string, ownerId: string): Promise<DocumentRecord | null> {
    const row = await this.db.document.findFirst({
      where: { id: documentId, vault: { ownerId } },
    });
    return row ? mapDocument(row) : null;
  }

  async getCiphertext(documentId: string, ownerId: string): Promise<Uint8Array> {
    const doc = await this.getDocument(documentId, ownerId);
    if (!doc) throw new Error('document not found');
    return this.blobs.get(doc.blobRef);
  }

  async deleteDocument(documentId: string, ownerId: string): Promise<void> {
    const doc = await this.getDocument(documentId, ownerId);
    if (!doc) throw new Error('document not found');
    await this.db.job.updateMany({
      where: { documentId: doc.id, ownerId },
      data: { documentId: null },
    });
    await this.db.document.delete({ where: { id: doc.id } });
    try {
      await this.blobs.delete(doc.blobRef);
    } catch {
      // Metadata is gone; orphan blob is acceptable for local/dev stores.
    }
  }

  async deleteVault(vaultId: string, ownerId: string): Promise<void> {
    const vault = await this.getVault(vaultId, ownerId);
    if (!vault) throw new Error('vault not found');
    const docs = await this.listDocuments(vaultId, ownerId);
    for (const doc of docs) {
      await this.deleteDocument(doc.id, ownerId);
    }
    await this.db.vault.delete({ where: { id: vaultId } });
  }

  /** @deprecated use getDocument — kept for early stub callers */
  async getSecretRef(id: string): Promise<string> {
    const row = await this.db.document.findUnique({ where: { id } });
    if (!row) throw new Error('document not found');
    return row.blobRef;
  }
}

export interface VaultKeyBackup {
  wrappedHex: string;
  ivHex: string;
  saltHex: string;
  version: number;
}

export class VaultKeyService {
  constructor(private readonly db: PrismaClient) {}

  async getBackup(ownerId: string): Promise<VaultKeyBackup | null> {
    const user = await this.db.user.findUnique({ where: { id: ownerId } });
    if (!user?.vaultKeyWrappedHex || !user.vaultKeyIvHex || !user.vaultKeySaltHex) {
      return null;
    }
    return {
      wrappedHex: user.vaultKeyWrappedHex,
      ivHex: user.vaultKeyIvHex,
      saltHex: user.vaultKeySaltHex,
      version: user.vaultKeyVersion,
    };
  }

  async putBackup(ownerId: string, backup: Omit<VaultKeyBackup, 'version'> & { version?: number }): Promise<VaultKeyBackup> {
    if (!/^[0-9a-fA-F]+$/.test(backup.wrappedHex)) throw new Error('invalid wrappedHex');
    if (!/^[0-9a-fA-F]{24}$/.test(backup.ivHex)) throw new Error('invalid ivHex');
    if (!/^[0-9a-fA-F]{32}$/.test(backup.saltHex)) throw new Error('invalid saltHex');
    const version = backup.version ?? 1;
    const user = await this.db.user.update({
      where: { id: ownerId },
      data: {
        vaultKeyWrappedHex: backup.wrappedHex.toLowerCase(),
        vaultKeyIvHex: backup.ivHex.toLowerCase(),
        vaultKeySaltHex: backup.saltHex.toLowerCase(),
        vaultKeyVersion: version,
      },
    });
    return {
      wrappedHex: user.vaultKeyWrappedHex!,
      ivHex: user.vaultKeyIvHex!,
      saltHex: user.vaultKeySaltHex!,
      version: user.vaultKeyVersion,
    };
  }
}
