import {
  Controller, Get, Post, Body, Param, Req, Query,
} from '@nestjs/common';
import { PublicService } from './public.service';
import type { Request } from 'express';
import { assertPublicTenantMatch } from '../../common/guards/tenant-access';

/** Public endpoints used by the landing page and school login discovery. */
@Controller('public')
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  @Get('plans')
  getPlans() {
    return this.publicService.getPlans();
  }

  /** Returns registered, non-deleted schools with their login availability. */
  @Get('schools')
  getSchools() {
    return this.publicService.getSchools();
  }

  @Get('slug-availability')
  checkSlugAvailability(@Query('slug') slug: string) {
    return this.publicService.checkSlugAvailability(slug);
  }

  @Get('tenant/slug/:slug')
  resolveBySlug(@Param('slug') slug: string, @Req() req: Request) {
    assertPublicTenantMatch(slug, {
      hostTenantSlug: (req as any).tenantSlug,
      headerTenantSlug: req.headers['x-schoolos-tenant'],
      origin: req.get('origin'),
      referer: req.get('referer'),
      rootDomain: process.env.ROOT_DOMAIN || 'schoolos.click',
    });
    return this.publicService.resolveBySlug(slug);
  }

  @Get('tenant/resolve')
  resolveFromHost(@Req() req: Request) {
    const tenantSlug = (req as any).tenantSlug;
    const tenantDomain = (req as any).tenantDomain;

    if (tenantSlug) return this.publicService.resolveBySlug(tenantSlug);
    if (tenantDomain) return this.publicService.resolveByDomain(tenantDomain);
    return { message: 'No tenant resolved from host', host: req.hostname };
  }

  @Post('contact')
  submitContact(@Body() body: { name: string; email: string; message: string; schoolName?: string }) {
    return this.publicService.submitContact(body);
  }

  @Post('tenant/slug/:slug/inquiry')
  submitSchoolInquiry(
    @Param('slug') slug: string,
    @Req() req: Request,
    @Body()
    body: {
      parentName: string;
      studentName?: string;
      phone: string;
      email?: string;
      grade?: string;
      message?: string;
      type?: 'ADMISSION' | 'CONTACT';
    },
  ) {
    assertPublicTenantMatch(slug, {
      hostTenantSlug: (req as any).tenantSlug,
      headerTenantSlug: req.headers['x-schoolos-tenant'],
      origin: req.get('origin'),
      referer: req.get('referer'),
      rootDomain: process.env.ROOT_DOMAIN || 'schoolos.click',
    });
    return this.publicService.submitSchoolInquiry(slug, body);
  }
}
