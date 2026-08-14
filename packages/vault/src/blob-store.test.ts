import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { LocalBlobStore, createBlobStore } from './blob-store.js';

describe('blob-store', () => {
  it('LocalBlobStore round-trips ciphertext', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'cipher-blob-'));
    try {
      const store = new LocalBlobStore(dir);
      const payload = new TextEncoder().encode('ciphertext-only');
      const key = await store.put('owner/vault/doc.bin', payload);
      assert.equal(key, 'owner/vault/doc.bin');
      const got = await store.get(key);
      assert.deepEqual(got, payload);
      await store.delete(key);
      await assert.rejects(() => store.get(key));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('createBlobStore uses local when S3 credentials missing', () => {
    const store = createBlobStore({
      BLOB_STORAGE_DIR: '.data/blobs-test',
      BLOB_STORAGE_BUCKET: 'cipher-dev',
    });
    assert.ok(store instanceof LocalBlobStore);
  });
});
