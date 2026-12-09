import { ForbiddenException } from '@nestjs/common';
import { assertTenantAccess } from './tenant-access';

describe('assertTenantAccess', () => {
  it('allows a school account when JWT, header, and trusted hostname all match', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', 'green-valley', true, 'https://green-valley.schoolos.click')).not.toThrow();
  });

  it('rejects a school account requesting another school tenant', () => {
    expect(() => assertTenantAccess('TEACHER', 'green-valley', 'city-school', true, 'https://green-valley.schoolos.click')).toThrow(ForbiddenException);
  });

  it('rejects a mismatched school hostname even when the tenant header matches the JWT', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', 'green-valley', true, 'https://city-school.schoolos.click')).toThrow(ForbiddenException);
  });

  it('rejects a tenant header that does not match the trusted hostname', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', 'city-school', true, 'https://green-valley.schoolos.click')).toThrow(ForbiddenException);
  });

  it('allows identity-only requests without tenant context for safe canonical URL recovery', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', 'city-school', false, 'https://old-alias.schoolos.click')).not.toThrow();
  });

  it('does not let a missing school association claim a tenant', () => {
    expect(() => assertTenantAccess('TEACHER', undefined, 'city-school', true, 'https://city-school.schoolos.click')).toThrow(ForbiddenException);
  });

  it('normalizes root domains with leading or trailing dots', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', 'green-valley', true, 'https://green-valley.schoolos.click', '.schoolos.click.')).not.toThrow();
  });

  it('rejects tenant origins that use a non-standard port', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', 'city-school', true, 'https://city-school.schoolos.click:4443')).toThrow(ForbiddenException);
  });

  it('rejects reserved platform subdomains as school tenant origins', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', 'admin', true, 'https://admin.schoolos.click')).toThrow(ForbiddenException);
  });

  it('allows platform super admins to access platform routes', () => {
    expect(() => assertTenantAccess('SUPER_ADMIN', undefined, 'green-valley')).not.toThrow();
  });

  it('rejects school API access when required tenant context is missing', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', undefined, true)).toThrow(ForbiddenException);
  });
});
