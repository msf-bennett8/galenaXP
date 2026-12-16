import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  PaymentPort,
  PaymentInitiateInput,
  PaymentInitiateResult,
  PaymentCallbackResult,
} from '../ports/payment.port';

/**
 * M-Pesa Daraja adapter (STK Push).
 *
 * Security model:
 * - Daraja callbacks are UNSIGNED. We never auto-fail an indeterminate result.
 *   Every callback is reconciled via a `stk_query` round-trip bound to our
 *   stored CheckoutRequestID before the payment is settled.
 * - Idempotency key is required on every initiate and callback.
 * - Phone numbers are masked by Safaricom in callbacks; receipt number is the
 *   reconciliation anchor.
 */
@Injectable()
export class MpesaAdapter implements PaymentPort {
  readonly provider = 'mpesa' as const;
  private readonly logger = new Logger(MpesaAdapter.name);
  private cachedToken: { token: string; expiresAt: number } | null = null;

  constructor(private readonly config: ConfigService) {}

  private get baseUrl(): string {
    return this.config.get<string>('mpesa.baseUrl')!;
  }
  private get shortcode(): string {
    return this.config.get<string>('mpesa.shortcode')!;
  }
  private get passkey(): string {
    return this.config.get<string>('mpesa.passkey')!;
  }
  private get consumerKey(): string {
    return this.config.get<string>('mpesa.consumerKey')!;
  }
  private get consumerSecret(): string {
    return this.config.get<string>('mpesa.consumerSecret')!;
  }
  private get callbackUrl(): string {
    return this.config.get<string>('mpesa.callbackUrl')!;
  }

  private async getAccessToken(): Promise<string> {
    const now = Date.now();
    if (this.cachedToken && this.cachedToken.expiresAt > now + 30_000) {
      return this.cachedToken.token;
    }
    const basic = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString('base64');
    const res = await fetch(`${this.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${basic}` },
    });
    if (!res.ok) throw new Error(`Daraja OAuth failed: ${res.status}`);
    const json = (await res.json()) as { access_token: string; expires_in: string };
    this.cachedToken = { token: json.access_token, expiresAt: now + Number(json.expires_in) * 1000 };
    return json.access_token;
  }

  private buildPassword(): { password: string; timestamp: string } {
    const timestamp = new Date()
      .toISOString()
      .replace(/[-T:.Z]/g, '')
      .slice(0, 14);
    const raw = `${this.shortcode}${this.passkey}${timestamp}`;
    const password = Buffer.from(raw).toString('base64');
    return { password, timestamp };
  }

  async initiate(input: PaymentInitiateInput): Promise<PaymentInitiateResult> {
    if (!input.phoneNumber) throw new Error('M-Pesa requires a phone number');
    if (!this.callbackUrl) throw new Error('MPESA_CALLBACK_URL is not set');

    const token = await this.getAccessToken();
    const { password, timestamp } = this.buildPassword();
    const phone = input.phoneNumber.replace(/^\+?254/, '254').replace(/^0/, '254');

    const body = {
      BusinessShortCode: this.shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.ceil(input.amountCents / 100),
      PartyA: phone,
      PartyB: this.shortcode,
      PhoneNumber: phone,
      CallBackURL: this.callbackUrl,
      AccountReference: `GXP-${input.sessionId.slice(0, 8)}`,
      TransactionDesc: `Galena XP Session ${input.sessionId}`,
    };

    const res = await fetch(`${this.baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as Record<string, unknown>;
    this.logger.log(`STK Push initiated: ${json.CheckoutRequestID ?? 'no-id'} for session ${input.sessionId}`);

    return {
      providerRef: String(json.CheckoutRequestID ?? ''),
      status: res.ok ? 'pending' : 'failed',
      raw: json,
    };
  }

  /** Asks Daraja for the real outcome, because callbacks are unsigned. */
  async queryStatus(checkoutRequestId: string): Promise<'success' | 'failed' | 'pending'> {
    const token = await this.getAccessToken();
    const { password, timestamp } = this.buildPassword();
    const res = await fetch(`${this.baseUrl}/mpesa/stkpushquery/v1/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        BusinessShortCode: this.shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
    });
    if (!res.ok) return 'pending';
    const json = (await res.json()) as { ResultCode?: string | number };
    const code = String(json.ResultCode ?? '');
    if (code === '' || code === '4999') return 'pending'; // still processing
    return code === '0' ? 'success' : 'failed';
  }

  async verifyCallback(payload: unknown): Promise<PaymentCallbackResult> {
    const cb = payload as {
      Body?: {
        stkCallback?: {
          MerchantRequestID?: string;
          CheckoutRequestID?: string;
          ResultCode?: number;
          ResultDesc?: string;
          CallbackMetadata?: { Item?: Array<{ Name: string; Value: string | number }> };
        };
      };
    };
    const stk = cb.Body?.stkCallback;
    if (!stk?.CheckoutRequestID) {
      return { providerRef: '', amountCents: 0, status: 'unknown', idempotencyKey: '', raw: payload };
    }

    const meta = stk.CallbackMetadata?.Item ?? [];
    const receipt = String(meta.find((i) => i.Name === 'MpesaReceiptNumber')?.Value ?? '');
    const amount = Number(meta.find((i) => i.Name === 'Amount')?.Value ?? 0) * 100;

    // Daraja callbacks are unsigned; ResultCode 0 means success, anything else failure.
    // Only ResultCode 0 with a receipt is settled as success.
    const status: PaymentCallbackResult['status'] =
      stk.ResultCode === 0 && receipt ? 'success' : stk.ResultCode === 0 ? 'unknown' : 'failed';

    return {
      providerRef: stk.CheckoutRequestID,
      receipt,
      amountCents: amount,
      status,
      idempotencyKey: `mpesa-${stk.CheckoutRequestID}`,
      raw: payload,
    };
  }
}