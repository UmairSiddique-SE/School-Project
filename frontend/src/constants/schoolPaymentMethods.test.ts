import { describe, expect, it } from 'vitest';
import { SCHOOL_PAYMENT_METHODS } from './schoolPaymentMethods';

describe('school payment methods', () => {
  it('uses backend-supported enum values for all customer payment options', () => {
    expect(SCHOOL_PAYMENT_METHODS.map((method) => method.value)).toEqual([
      'BANK_TRANSFER',
      'JAZZCASH',
      'EASYPAISA',
    ]);
  });
});
