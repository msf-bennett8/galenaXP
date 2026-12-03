import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EmailSenderPort, SendEmailInput } from '../ports/email-sender.port';

@Injectable()
export class ResendAdapter implements EmailSenderPort {
  readonly provider = 'resend' as const;
  private readonly logger = new Logger(ResendAdapter.name);

  constructor(private readonly config: ConfigService) {}

  async send(_input: SendEmailInput): Promise<{ messageId: string }> {
    throw new Error('ResendAdapter.send not implemented — Phase 3');
  }
}