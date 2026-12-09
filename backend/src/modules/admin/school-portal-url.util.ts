export interface SchoolPortalUrls {
  schoolUrl: string;
  loginPath: string;
  loginUrl: string;
}

/**
 * Builds the canonical public and login URLs for an approved school.
 * Production root-domain deployments use the school's own wildcard subdomain;
 * preview and local deployments keep the path-based fallback.
 */
export function buildSchoolPortalUrls(
  schoolSlug: string,
  frontendUrl: string,
  rootDomain: string,
): SchoolPortalUrls {
  const slug = encodeURIComponent(String(schoolSlug || '').trim().toLowerCase());
  const appUrl = String(frontendUrl || '').trim().replace(/\/+$/g, '');
  const normalizedRoot = String(rootDomain || '')
    .trim()
    .toLowerCase()
    .replace(/^\.+|\.+$/g, '');

  let appHostname = '';
  try {
    appHostname = new URL(appUrl).hostname.toLowerCase();
  } catch {
    // Invalid preview URL falls back to the supplied app URL below.
  }

  const isPlatformRoot = Boolean(normalizedRoot) &&
    (appHostname === normalizedRoot || appHostname === `www.${normalizedRoot}`);
  const schoolOrigin = isPlatformRoot ? `https://${slug}.${normalizedRoot}` : appUrl;
  const loginPath = isPlatformRoot ? '/login' : `/school-login/${slug}`;

  return {
    schoolUrl: isPlatformRoot ? schoolOrigin : `${appUrl}/school/${slug}`,
    loginPath,
    loginUrl: `${schoolOrigin}${loginPath}`,
  };
}
