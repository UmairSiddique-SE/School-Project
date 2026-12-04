import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

export type TenantRequest = Request & {
  tenantSlug?: string;
  tenantDomain?: string;
};

const RESERVED_SUBDOMAINS = new Set([
  'www',
  'api',
  'admin',
  'app',
  'mail',
  'support',
  'help',
  'portal',
  'login',
  'super-admin',
]);

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  private readonly rootDomain = (process.env.ROOT_DOMAIN || 'schoolos.click')
    .trim()
    .toLowerCase()
    .replace(/^\.+|\.+$/g, '');

  use(req: TenantRequest, _res: Response, next: NextFunction) {
    const rawHost = req.hostname || req.headers.host || '';
    const hostname = rawHost.split(':')[0].trim().toLowerCase();
    const rootDomain = this.rootDomain;

    if (hostname === rootDomain || hostname === `www.${rootDomain}`) {
      next();
      return;
    }

    if (hostname.endsWith(`.${rootDomain}`)) {
      const subdomain = hostname.slice(0, -(rootDomain.length + 1));
      // A tenant is exactly one DNS label. Platform labels and nested hosts
      // must never be interpreted as a school slug.
      if (
        /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(subdomain) &&
        !RESERVED_SUBDOMAINS.has(subdomain)
      ) {
        req.tenantSlug = subdomain;
      }
      next();
      return;
    }

    // Preserve custom-domain metadata for a later database-backed resolver.
    // Do not use this value as a tenant identity without verifying ownership.
    if (
      hostname &&
      hostname !== 'localhost' &&
      !hostname.endsWith('.localhost')
    ) {
      req.tenantDomain = hostname;
    }

    next();
  }
}
