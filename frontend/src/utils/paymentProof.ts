export function hasPaymentProof(reference: string, screenshot: string): boolean {
  return Boolean(reference.trim() || screenshot.trim());
}
