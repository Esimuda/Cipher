import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from '@aws-sdk/client-s3';

export interface BlobStore {
  put(key: string, data: Uint8Array): Promise<string>;
  get(key: string): Promise<Uint8Array>;
  /** Best-effort delete; missing keys are ignored. */
  delete(key: string): Promise<void>;
}

/** Local filesystem ciphertext store. */
export class LocalBlobStore implements BlobStore {
  constructor(private readonly rootDir: string) {}

  async put(key: string, data: Uint8Array): Promise<string> {
    const full = path.join(this.rootDir, key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, Buffer.from(data));
    return key;
  }

  async get(key: string): Promise<Uint8Array> {
    const full = path.join(this.rootDir, key);
    const buf = await readFile(full);
    return new Uint8Array(buf);
  }

  async delete(key: string): Promise<void> {
    const full = path.join(this.rootDir, key);
    try {
      await unlink(full);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') throw error;
    }
  }
}

export interface S3BlobStoreConfig {
  bucket: string;
  region?: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle?: boolean;
  prefix?: string;
}

/** S3-compatible ciphertext store (AWS / MinIO / R2). */
export class S3BlobStore implements BlobStore {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly prefix: string;

  constructor(config: S3BlobStoreConfig) {
    const clientConfig: S3ClientConfig = {
      region: config.region ?? 'auto',
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    };
    if (config.endpoint) {
      clientConfig.endpoint = config.endpoint;
      clientConfig.forcePathStyle = config.forcePathStyle ?? true;
    }
    this.client = new S3Client(clientConfig);
    this.bucket = config.bucket;
    this.prefix = (config.prefix ?? 'cipher').replace(/\/$/, '');
  }

  private objectKey(key: string): string {
    return `${this.prefix}/${key}`.replace(/\\/g, '/');
  }

  async put(key: string, data: Uint8Array): Promise<string> {
    const objectKey = this.objectKey(key);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
        Body: Buffer.from(data),
        ContentType: 'application/octet-stream',
      }),
    );
    return key;
  }

  async get(key: string): Promise<Uint8Array> {
    const objectKey = this.objectKey(key);
    const out = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      }),
    );
    const bytes = await out.Body?.transformToByteArray();
    if (!bytes) throw new Error(`empty object for key ${key}`);
    return new Uint8Array(bytes);
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: this.objectKey(key),
      }),
    );
  }
}

export interface BlobStoreEnv {
  BLOB_STORAGE_DIR?: string;
  BLOB_STORAGE_BUCKET?: string;
  BLOB_STORAGE_ENDPOINT?: string;
  BLOB_STORAGE_REGION?: string;
  BLOB_STORAGE_ACCESS_KEY?: string;
  BLOB_STORAGE_SECRET_KEY?: string;
  BLOB_STORAGE_FORCE_PATH_STYLE?: boolean;
  BLOB_STORAGE_PREFIX?: string;
}

/** Prefer S3 when bucket + keys are set; otherwise local directory. */
export function createBlobStore(env: BlobStoreEnv): BlobStore {
  const bucket = env.BLOB_STORAGE_BUCKET?.trim();
  const accessKeyId = env.BLOB_STORAGE_ACCESS_KEY?.trim();
  const secretAccessKey = env.BLOB_STORAGE_SECRET_KEY?.trim();
  if (bucket && accessKeyId && secretAccessKey) {
    return new S3BlobStore({
      bucket,
      endpoint: env.BLOB_STORAGE_ENDPOINT,
      region: env.BLOB_STORAGE_REGION,
      accessKeyId,
      secretAccessKey,
      forcePathStyle: env.BLOB_STORAGE_FORCE_PATH_STYLE ?? true,
      prefix: env.BLOB_STORAGE_PREFIX,
    });
  }
  return new LocalBlobStore(env.BLOB_STORAGE_DIR ?? '.data/blobs');
}
