export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  idempotencyKey: string;
}

export interface EmailSenderPort {
  readonly provider: 'resend' | 'smtp' | 'ses';
  send(input: SendEmailInput): Promise<{ messageId: string }>;
}