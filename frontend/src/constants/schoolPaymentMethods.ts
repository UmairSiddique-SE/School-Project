export const SCHOOL_PAYMENT_METHODS = [
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'JAZZCASH', label: 'JazzCash' },
  { value: 'EASYPAISA', label: 'Easypaisa' },
] as const;

export type SchoolPaymentMethod = (typeof SCHOOL_PAYMENT_METHODS)[number]['value'];
