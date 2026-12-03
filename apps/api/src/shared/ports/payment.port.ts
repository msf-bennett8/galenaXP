export interface PaymentInitiateInput {
  sessionId: string;
  amountCents: number;
  phoneNumber?: string;
  idempotencyKey: string;
}

export interface PaymentInitiateResult {
  providerRef: string;
  status: 'pending' | 'success' | 'failed';
  raw?: unknown;
}

export interface PaymentCallbackResult {
  providerRef: string;
  receipt?: string;
  amountCents: number;
  status: 'success' | 'failed' | 'unknown';
  idempotencyKey: string;
  raw: unknown;
}

export interface PaymentPort {
  readonly provider: 'mpesa' | 'stripe';
  initiate(input: PaymentInitiateInput): Promise<PaymentInitiateResult>;
  verifyCallback(payload: unknown): Promise<PaymentCallbackResult>;
}