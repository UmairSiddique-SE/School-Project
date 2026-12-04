import { ForbiddenException } from '@nestjs/common';

/**
 * A tenant header is a routing constraint, never an identity or authorization
 * credential. The authenticated user's school association remains authoritative.
 */
export function assertTenantAccess(
  role: string,
  authenticatedSchoolSlug: string | undefined,
  requestedTenantSlug: string | undefined,
): void {
  if (role === 'SUPER_ADMIN' || !requestedTenantSlug) return;

  const requested = requestedTenantSlug.trim().toLowerCase();
  const authenticated = authenticatedSchoolSlug?.trim().toLowerCase();

  if (!authenticated || authenticated !== requested) {
    throw new ForbiddenException('This account cannot access the requested school portal');
  }
}
