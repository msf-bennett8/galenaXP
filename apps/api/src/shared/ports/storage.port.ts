export interface UploadInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface StoragePort {
  readonly provider: 's3' | 'minio';
  upload(input: UploadInput): Promise<{ url: string; key: string }>;
  getSignedUrl(key: string, expiresInSeconds?: number): Promise<string>;
  delete(key: string): Promise<void>;
}