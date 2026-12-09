/**
 * Normalize a Pakistani CNIC / B-Form to exactly 13 digits.
 * Invalid, partial, or empty values are treated as absent.
 */
export function normalizeCnic(value?: string | null): string | null {
  if (!value) return null;
  const digits = String(value).replace(/\D/g, '');
  return digits.length === 13 ? digits : null;
}

/** Return a display-safe CNIC mask, e.g. *****-*******-1. */
export function maskCnic(value?: string | null): string | null {
  const digits = normalizeCnic(value);
  if (!digits) return null;
  return `*****-*******-${digits.slice(-1)}`;
}

/** Return the canonical 5-7-1 formatted representation of a valid CNIC. */
export function formatCnic(value?: string | null): string | null {
  const digits = normalizeCnic(value);
  if (!digits) return null;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}
