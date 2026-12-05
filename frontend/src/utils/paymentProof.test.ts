import { describe, expect, it } from 'vitest';
import { hasPaymentProof } from './paymentProof';

describe('payment proof validation', () => {
  it('accepts a transaction reference without a screenshot', () => {
    expect(hasPaymentProof('TXN-12345', '')).toBe(true);
  });

  it('accepts a screenshot without a transaction reference', () => {
    expect(hasPaymentProof('', 'data:image/jpeg;base64,abc')).toBe(true);
  });

  it('rejects an empty reference and screenshot', () => {
    expect(hasPaymentProof('  ', '')).toBe(false);
  });
});
