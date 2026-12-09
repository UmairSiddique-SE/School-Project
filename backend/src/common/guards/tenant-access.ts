import { ForbiddenException } from '@nestjs/common';

const RESERVED_SUBDOMAINS = new Set([
  'www', 'api', 'admin', 'app', 'mail', 'support', 'help', 'portal', 'login', 'super-admin',
]);

function tenantSlugFromOrigin(origin: string | undefined, rootDomain: string): string | undefined {
  if (!origin) return undefined;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password) {
      return undefined;
    }

    const normalizedRoot = rootDomain.trim().toLowerCase().replace(/^\\.+|\\.+$/g, '');
    if (!normalizedRoot) return undefined;
    const hostname = parsed.hostname.toLowerCase();
    const suffix = `.${normalizedRoot}`;
    if (!hostname.endsWith(suffix)) return undefined;

    const slug = hostname.slice(0, -suffix.length);
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug) || RESERVED_SUBDOMAINS.has(slug)) {
      return undefined;
    }
    return slug;
  } catch {
    return undefined;
  }
}

/**
 * Tenant isolation is enforced on every tenant-scoped request by requiring
 * the JWT school, explicit tenant header, and trusted SchoolOS subdomain to
 * agree. Only narrowly scoped identity/onboarding endpoints may omit tenant
 * context so the client can discover its authenticated school and redirect
 * to that school's canonical hostname.
 */
export function assertTenantAccess(
  role: string,
  authenticatedSchoolSlug: string | undefined,
  requestedTenantSlug: string | undefined,
  requireTenantContext = false,
  requestOrigin?: string,
  rootDomain = 'schoolos.click',
): void {
  if (role === 'SUPER_ADMIN') return;

  // Identity-only endpoints (e.g. /auth/me) return only the caller's own
  // profile. They intentionally omit tenant checks to permit safe canonical
  // URL recovery when a user opens an old/incorrect school hostname.
  if (!requireTenantContext) return;

  const requested = requestedTenantSlug?.trim().toLowerCase();
  const authenticated = authenticatedSchoolSlug?.trim().toLowerCase();
  const originTenant = tenantSlugFromOrigin(requestOrigin, rootDomain);

  if (originTenant && (!authenticated || originTenant !== authenticated)) {
    throw new ForbiddenException('This account cannot access the requested school portal');
  }
  if (originTenant && requested !== originTenant) {
    throw new ForbiddenException('The school portal origin does not match the requested tenant');
  }

  if (!requested) {
    throw new ForbiddenException('A school portal URL is required for this account');
  }

  if (!authenticated || authenticated !== requested) {
    throw new ForbiddenException('This account cannot access the requested school portal');
  }
}
