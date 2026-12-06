import { MpesaAdapter } from '../src/shared/adapters/mpesa.adapter';

/**
 * Stub ConfigService that satisfies the subset of the API MpesaAdapter uses.
 * Avoids @nestjs/testing and @nestjs/config for a pure unit test.
 */
const stubConfig = {
  get: <T = string>(key: string): T => {
    const values: Record<string, string> = {
      'mpesa.baseUrl': 'https://sandbox.safaricom.co.ke',
      'mpesa.shortcode': '174379',
      'mpesa.passkey': 'test',
      'mpesa.consumerKey': 'test',
      'mpesa.consumerSecret': 'test',
      'mpesa.callbackUrl': 'https://example.com/callback',
    };
    return values[key] as unknown as T;
  },
};

const successPayload = {
  Body: {
    stkCallback: {
      MerchantRequestID: '29115-34620561-1',
      CheckoutRequestID: 'ws_CO_191220191020363925',
      ResultCode: 0,
      ResultDesc: 'The service request is processed successfully.',
      CallbackMetadata: {
        Item: [
          { Name: 'Amount', Value: 40.0 },
          { Name: 'MpesaReceiptNumber', Value: 'NLJ7RT61SV' },
          { Name: 'TransactionDate', Value: 20191219102115 },
          { Name: 'PhoneNumber', Value: 254708374149 },
        ],
      },
    },
  },
};

const cancelledPayload = {
  Body: {
    stkCallback: {
      MerchantRequestID: '29115-34620561-2',
      CheckoutRequestID: 'ws_CO_191220191020363926',
      ResultCode: 1032,
      ResultDesc: 'Request cancelled by user',
    },
  },
};

const insufficientFundsPayload = {
  Body: {
    stkCallback: {
      MerchantRequestID: '29115-34620561-3',
      CheckoutRequestID: 'ws_CO_191220191020363927',
      ResultCode: 1,
      ResultDesc: 'The balance is insufficient for the transaction',
    },
  },
};

const malformedPayload = { foo: 'bar' };

describe('MpesaAdapter.verifyCallback', () => {
  let adapter: MpesaAdapter;

  beforeAll(() => {
    adapter = new MpesaAdapter(stubConfig as never);
  });

  it('parses a successful callback', async () => {
    const result = await adapter.verifyCallback(successPayload);
    expect(result.providerRef).toBe('ws_CO_191220191020363925');
    expect(result.receipt).toBe('NLJ7RT61SV');
    expect(result.amountCents).toBe(4000);
    expect(result.status).toBe('success');
    expect(result.idempotencyKey).toBe('mpesa-ws_CO_191220191020363925');
  });

  it('flags a cancelled callback as failed', async () => {
    const result = await adapter.verifyCallback(cancelledPayload);
    expect(result.status).toBe('failed');
    expect(result.receipt).toBe('');
    expect(result.idempotencyKey).toBe('mpesa-ws_CO_191220191020363926');
  });

  it('flags insufficient funds as failed', async () => {
    const result = await adapter.verifyCallback(insufficientFundsPayload);
    expect(result.status).toBe('failed');
    expect(result.idempotencyKey).toBe('mpesa-ws_CO_191220191020363927');
  });

  it('returns unknown for malformed payload without throwing', async () => {
    const result = await adapter.verifyCallback(malformedPayload);
    expect(result.status).toBe('unknown');
    expect(result.idempotencyKey).toBe('');
  });

  it('treats ResultCode 0 without a receipt as unknown (never auto-succeeds)', async () => {
    const noReceipt = JSON.parse(JSON.stringify(successPayload));
    noReceipt.Body.stkCallback.CallbackMetadata.Item = [{ Name: 'Amount', Value: 40.0 }];
    const result = await adapter.verifyCallback(noReceipt);
    expect(result.status).toBe('unknown');
  });
});