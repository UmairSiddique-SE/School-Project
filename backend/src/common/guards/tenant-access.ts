import { ForbiddenException } from '@nestjs/common';

/**
 * The authenticated user's school association is authoritative.
 * The tenant header is only a routing constraint and must match the JWT user's
 * school. Browser hostnames are deliberately not used as authorization data:
 * schools may be reached through aliases/custom subdomains while the canonical
 * school slug is carried in the portal path and X-SchoolOS-Tenant header.
 */
export function assertTenantAccess(
  role: string,
  authenticatedSchoolSlug: string | undefined,
  requestedTenantSlug: string | undefined,
  requireTenantContext = false,
): void {
  if (role === 'SUPER_ADMIN') return;

  const requested = requestedTenantSlug?.trim().toLowerCase();
  const authenticated = authenticatedSchoolSlug?.trim().toLowerCase();

  if (!requested) {
    if (requireTenantContext) {
      throw new ForbiddenException('A school portal URL is required for this account');
    }
    return;
  }

  if (!authenticated || authenticated !== requested) {
    throw new ForbiddenException('This account cannot access the requested school portal');
  }
}
