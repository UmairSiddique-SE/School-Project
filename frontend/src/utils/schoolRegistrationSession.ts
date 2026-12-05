export type PendingSchoolRegistration = {
  verificationUserId: string;
  planKey: 'PROFESSIONAL';
  form: Record<string, unknown>;
};

const safeFormKeys = [
  'schoolName', 'schoolSlug', 'schoolCode', 'schoolType', 'logoUrl',
  'province', 'city', 'address', 'adminName', 'adminEmail', 'adminPhone',
] as const;

function sanitizeForm(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  return Object.fromEntries(
    safeFormKeys
      .filter((key) => typeof source[key] === 'string')
      .map((key) => [key, source[key]]),
  );
}

export function parsePendingSchoolRegistration(raw: string | null): PendingSchoolRegistration | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const value = parsed as Record<string, unknown>;
    if (typeof value.verificationUserId !== 'string' || !value.verificationUserId.trim()) return null;
    return {
      verificationUserId: value.verificationUserId,
      planKey: 'PROFESSIONAL',
      form: sanitizeForm(value.form),
    };
  } catch {
    return null;
  }
}

export function serializePendingSchoolRegistration(
  verificationUserId: string,
  form: Record<string, unknown>,
): string {
  return JSON.stringify({
    verificationUserId,
    planKey: 'PROFESSIONAL',
    form: sanitizeForm(form),
  });
}
