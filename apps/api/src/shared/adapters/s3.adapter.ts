import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { StoragePort, UploadInput } from '../ports/storage.port';

@Injectable()
export class S3Adapter implements StoragePort {
  readonly provider = 's3' as const;
  private readonly logger = new Logger(S3Adapter.name);

  constructor(private readonly config: ConfigService) {}

  async upload(_input: UploadInput): Promise<{ url: string; key: string }> {
    throw new Error('S3Adapter.upload not implemented — Phase 3');
  }

  async getSignedUrl(_key: string, _expiresInSeconds = 3600): Promise<string> {
    throw new Error('S3Adapter.getSignedUrl not implemented — Phase 3');
  }

  async delete(_key: string): Promise<void> {
    throw new Error('S3Adapter.delete not implemented — Phase 3');
  }
}