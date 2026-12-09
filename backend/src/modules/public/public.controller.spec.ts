import { ForbiddenException } from '@nestjs/common';
import { PublicController } from './public.controller';
import { PublicService } from './public.service';

describe('PublicController tenant isolation', () => {
  const publicService = {
    resolveBySlug: jest.fn().mockResolvedValue({ slug: 'umair-model-school' }),
    submitSchoolInquiry: jest.fn().mockResolvedValue({ ok: true }),
  } as unknown as PublicService;

  let controller: PublicController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new PublicController(publicService);
  });

  const makeReq = (overrides: {
    tenantSlug?: string;
    headers?: Record<string, string>;
  } = {}) => ({
    tenantSlug: overrides.tenantSlug,
    headers: overrides.headers || {},
    get: (name: string) => overrides.headers?.[name.toLowerCase()],
  }) as any;

  it('allows resolving a school slug from the root platform domain', async () => {
    await expect(
      controller.resolveBySlug(
        'sarfraz-grammmer-school-2',
        makeReq({ headers: { origin: 'https://schoolos.click' } }),
      ),
    ).resolves.toEqual({ slug: 'umair-model-school' });
  });

  it('allows resolving the matching school slug from its own subdomain', async () => {
    await expect(
      controller.resolveBySlug(
        'umair-model-school',
        makeReq({
          tenantSlug: 'umair-model-school',
          headers: {
            origin: 'https://umair-model-school.schoolos.click',
            'x-schoolos-tenant': 'umair-model-school',
          },
        }),
      ),
    ).resolves.toEqual({ slug: 'umair-model-school' });
  });

  it('blocks resolving a different school slug from another school subdomain', () => {
    expect(() =>
      controller.resolveBySlug(
        'sarfraz-grammmer-school-2',
        makeReq({
          tenantSlug: 'umair-model-school',
          headers: {
            origin: 'https://umair-model-school.schoolos.click',
            'x-schoolos-tenant': 'umair-model-school',
          },
        }),
      ),
    ).toThrow(ForbiddenException);
    expect(publicService.resolveBySlug).not.toHaveBeenCalled();
  });

  it('blocks submitting an inquiry to a different school when origin or header identifies another tenant', () => {
    expect(() =>
      controller.submitSchoolInquiry(
        'sarfraz-grammmer-school-2',
        makeReq({
          headers: {
            origin: 'https://umair-model-school.schoolos.click',
          },
        }),
        { parentName: 'Parent', phone: '03001234567' },
      ),
    ).toThrow(ForbiddenException);
    expect(publicService.submitSchoolInquiry).not.toHaveBeenCalled();
  });
});
