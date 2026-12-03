import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { MpesaAdapter } from '../src/shared/adapters/mpesa.adapter';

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

  beforeAll(async () => {
    process.env.MPESA_CONSUMER_KEY = 'test';
    process.env.MPESA_CONSUMER_SECRET = 'test';
    process.env.MPESA_PASSKEY = 'test';
    process.env.MPESA_SHORTCODE = '174379';
    process.env.MPESA_ENVIRONMENT = 'sandbox';
    process.env.MPESA_CALLBACK_URL = 'https://example.com/callback';

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, load: [() => ({ mpesa: {
        consumerKey: process.env.MPESA_CONSUMER_KEY,
        consumerSecret: process.env.MPESA_CONSUMER_SECRET,
        passkey: process.env.MPESA_PASSKEY,
        shortcode: process.env.MPESA_SHORTCODE,
        environment: process.env.MPESA_ENVIRONMENT,
        callbackUrl: process.env.MPESA_CALLBACK_URL,
        baseUrl: 'https://sandbox.safaricom.co.ke',
      } })] })],
      providers: [MpesaAdapter],
    }).compile();

    adapter = moduleRef.get(MpesaAdapter);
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