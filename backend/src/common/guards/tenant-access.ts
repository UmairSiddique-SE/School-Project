import { ForbiddenException } from '@nestjs/common';

const RESERVED_SUBDOMAINS = new Set([
  'www', 'api', 'admin', 'app', 'mail', 'support', 'help', 'portal', 'login', 'super-admin',
]);

export function tenantSlugFromOrigin(origin: string | undefined, rootDomain: string): string | undefined {
  if (!origin) return undefined;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password) {
      return undefined;
    }

    const normalizedRoot = rootDomain.trim().toLowerCase().replace(/^\.+|\.+$/g, '');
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
 * A tenant header is a routing constraint, never an identity or authorization
 * credential. The authenticated user's school association remains authoritative.
 * When a browser origin identifies a tenant, it must agree with both the JWT
 * user's school and the explicit tenant header.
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
    if (requireTenantContext) {
      throw new ForbiddenException('A school portal URL is required for this account');
    }
    return;
  }

  if (!authenticated || authenticated !== requested) {
    throw new ForbiddenException('This account cannot access the requested school portal');
  }
}

/**
 * Prevents a tenant subdomain or explicit tenant header from querying or
 * submitting public data for a different school slug.
 */
export function assertPublicTenantMatch(
  requestedSlug: string,
  options: {
    hostTenantSlug?: string;
    headerTenantSlug?: string | string[];
    origin?: string;
    referer?: string;
    rootDomain?: string;
  },
): void {
  const target = requestedSlug.trim().toLowerCase();
  const rootDomain = options.rootDomain || 'schoolos.click';

  let originToCheck = options.origin;
  if (!originToCheck && options.referer) {
    try {
      originToCheck = new URL(options.referer).origin;
    } catch {
      originToCheck = undefined;
    }
  }

  const hostTenant = options.hostTenantSlug?.trim().toLowerCase();
  if (hostTenant && hostTenant !== target) {
    throw new ForbiddenException('This school portal cannot access another school');
  }

  const originTenant = tenantSlugFromOrigin(originToCheck, rootDomain);
  if (originTenant && originTenant !== target) {
    throw new ForbiddenException('This school portal origin cannot access another school');
  }

  const rawHeader = Array.isArray(options.headerTenantSlug)
    ? options.headerTenantSlug[0]
    : options.headerTenantSlug;
  const headerTenant = rawHeader?.trim().toLowerCase();
  if (headerTenant && headerTenant !== target) {
    throw new ForbiddenException('Requested tenant header does not match the school slug');
  }
}
