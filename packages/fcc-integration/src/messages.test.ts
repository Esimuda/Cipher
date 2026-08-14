import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FCC_OP_COMMANDS } from './constants.js';
import { encodeDocInstruction, senderMethodForCommand } from './messages.js';

const FAKE_SEAL = Buffer.from(
  JSON.stringify({
    v: 1,
    alg: 'aes-256-gcm+rsa-oaep-sha256',
    ivHex: '00'.repeat(12),
    ciphertextHex: '11'.repeat(32),
    wrappedDekB64: Buffer.from('dek').toString('base64'),
  }),
  'utf8',
).toString('base64');

describe('encodeDocInstruction', () => {
  it('encodes ping', () => {
    const encoded = encodeDocInstruction({
      command: FCC_OP_COMMANDS.PING,
      body: { nonce: 'n-1' },
    });
    assert.equal(encoded.opType, 'DOC');
    assert.equal(encoded.opCommand, 'PING');
    assert.equal(encoded.messageUtf8, '{"nonce":"n-1"}');
    assert.ok(encoded.messageBytes.byteLength > 0);
  });

  it('encodes summarize with sealed payload (no plaintext)', () => {
    const encoded = encodeDocInstruction({
      command: FCC_OP_COMMANDS.SUMMARIZE,
      body: {
        jobId: 'j1',
        documentCommitment: '0xabc',
        blobRef: 'vaults/v1/docs/d1.bin',
        sealedPayloadB64: FAKE_SEAL,
        maxWords: 80,
      },
    });
    assert.equal(encoded.opCommand, 'SUMMARIZE');
    assert.ok(!encoded.messageUtf8.includes('"text"'));
    assert.ok(encoded.messageUtf8.includes('sealedPayloadB64'));
  });

  it('rejects empty sealedPayloadB64', () => {
    assert.throws(
      () =>
        encodeDocInstruction({
          command: FCC_OP_COMMANDS.SUMMARIZE,
          body: {
            jobId: 'j',
            documentCommitment: '0x1',
            blobRef: 'ref',
            sealedPayloadB64: '',
          },
        }),
      /sealedPayloadB64 must not be empty/,
    );
  });

  it('rejects plaintext text field on body', () => {
    assert.throws(
      () =>
        encodeDocInstruction({
          command: FCC_OP_COMMANDS.SUMMARIZE,
          body: {
            jobId: 'j',
            documentCommitment: '0x1',
            blobRef: 'ref',
            sealedPayloadB64: FAKE_SEAL,
            text: 'secret contract',
          } as never,
        }),
      /plaintext_forbidden/,
    );
  });

  it('maps commands to sender methods', () => {
    assert.equal(senderMethodForCommand(FCC_OP_COMMANDS.SUMMARIZE), 'sendSummarize');
    assert.equal(senderMethodForCommand(FCC_OP_COMMANDS.COMPARE), 'sendCompare');
  });
});
