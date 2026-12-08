const RESERVED_SUBDOMAINS = new Set([
  'api',
  'www',
  'admin',
  'app',
  'mail',
  'support',
  'help',
  'portal',
  'login',
  'super-admin',
]);

export function isReservedSchoolSubdomain(slug: string): boolean {
  return RESERVED_SUBDOMAINS.has(String(slug || '').trim().toLowerCase());
}

/**
 * Shared origin policy for credentialed CORS and refresh-cookie CSRF checks.
 * Tenant subdomains are accepted only over HTTPS and only as one DNS label.
 */
export function isAllowedSchoolOrigin(
  origin: string,
  configuredOrigins: string[],
  rootDomain: string,
): boolean {
  if (configuredOrigins.includes(origin)) return true;

  try {
    const parsed = new URL(origin);
    if (
      parsed.protocol !== 'https:' ||
      parsed.port ||
      parsed.username ||
      parsed.password
    ) {
      return false;
    }

    const normalizedRoot = rootDomain
      .trim()
      .toLowerCase()
      .replace(/^\.+|\.+$/g, '');
    if (!normalizedRoot) return false;

    const suffix = `.${normalizedRoot}`;
    const hostname = parsed.hostname.toLowerCase();
    if (!hostname.endsWith(suffix)) return false;

    const subdomain = hostname.slice(0, -suffix.length);
    return (
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(subdomain) &&
      !RESERVED_SUBDOMAINS.has(subdomain)
    );
  } catch {
    return false;
  }
}
