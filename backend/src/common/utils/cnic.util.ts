/**
 * Normalize Pakistani CNIC / B-Form to 13 digits (strips dashes/spaces).
 * Returns null if empty or not provided.
 */
export function normalizeCnic(value?: string | null): string | null {
  if (!value) return null;
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return null;
  return digits;
}

/**
 * Mask CNIC for safe UI/API display (e.g. *****-*******-1).
 */
export function maskCnic(value?: string | null): string | null {
  const digits = normalizeCnic(value);
  if (!digits) return null;
  if (digits.length === 13) {
    return `*****-*******-${digits.slice(-1)}`;
  }
  if (digits.length <= 2) return '****';
  return `${'*'.repeat(digits.length - 1)}${digits.slice(-1)}`;
}
