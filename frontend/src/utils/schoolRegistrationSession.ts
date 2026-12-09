export type PendingSchoolRegistration = {
  verificationUserId: string;
  planKey: 'PROFESSIONAL';
  form: Record<string, unknown>;
};

export const PENDING_SCHOOL_REGISTRATION_KEY = 'schoolos_pending_school_registration';
export const LEGACY_PENDING_SCHOOL_REGISTRATION_KEY = 'edusphere_pending_school_registration';
export const REGISTRATION_DRAFT_KEY = 'schoolos_registration_draft';
export const LEGACY_REGISTRATION_DRAFT_KEY = 'edusphere_registration_draft';

const safeFormKeys = [
  'schoolName', 'schoolSlug', 'schoolCode', 'schoolType', 'logoUrl',
  'province', 'city', 'address', 'adminName', 'adminEmail', 'adminPhone',
] as const;

export function isEmailLikeAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function sanitizeRegistrationForm<T extends Record<string, unknown>>(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  return Object.fromEntries(
    safeFormKeys
      .filter((key) => typeof source[key] === 'string')
      .map((key) => {
        const raw = source[key] as string;
        if (key === 'address' && isEmailLikeAddress(raw)) {
          return [key, ''];
        }
        return [key, raw];
      }),
  );
}

export function clearPendingSchoolRegistrationStorage(): void {
  try {
    sessionStorage.removeItem(PENDING_SCHOOL_REGISTRATION_KEY);
    sessionStorage.removeItem(LEGACY_PENDING_SCHOOL_REGISTRATION_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

export function clearRegistrationDraftStorage(): void {
  try {
    sessionStorage.removeItem(REGISTRATION_DRAFT_KEY);
    sessionStorage.removeItem(LEGACY_REGISTRATION_DRAFT_KEY);
  } catch {
    // Ignore storage access errors.
  }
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
      form: sanitizeRegistrationForm(value.form),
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
    form: sanitizeRegistrationForm(form),
  });
}
