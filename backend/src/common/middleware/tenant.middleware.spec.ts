import { TenantMiddleware } from './tenant.middleware';

describe('TenantMiddleware', () => {
  const middleware = new TenantMiddleware();
  const resolve = (hostname: string) => {
    const req: any = { hostname, headers: { host: hostname } };
    const next = jest.fn();
    middleware.use(req, {} as any, next);
    return { req, next };
  };

  it('resolves a single school subdomain under schoolos.click', () => {
    const { req, next } = resolve('green-valley.schoolos.click');
    expect(req.tenantSlug).toBe('green-valley');
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('does not treat platform and infrastructure subdomains as school tenants', () => {
    for (const host of ['www.schoolos.click', 'api.schoolos.click', 'admin.schoolos.click', 'super-admin.schoolos.click']) {
      expect(resolve(host).req.tenantSlug).toBeUndefined();
    }
  });

  it('does not resolve nested or unrelated hostnames as school tenants', () => {
    expect(resolve('a.b.schoolos.click').req.tenantSlug).toBeUndefined();
    expect(resolve('green-valley.example.com').req.tenantSlug).toBeUndefined();
  });
});
