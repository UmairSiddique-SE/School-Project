import { ForbiddenException } from '@nestjs/common';
import { assertTenantAccess } from './tenant-access';

describe('assertTenantAccess', () => {
  it('allows a school account to access its own canonical tenant', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', 'green-valley', true)).not.toThrow();
  });

  it('allows a school account to use its canonical path when the browser host is an alias', () => {
    // Hostname is intentionally not an authorization input. The guard receives
    // the canonical path slug in X-SchoolOS-Tenant and verifies it against JWT.
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'sarfraz-grammmer-school-2', 'sarfraz-grammmer-school-2', true)).not.toThrow();
  });

  it('rejects a school account requesting another school tenant', () => {
    expect(() => assertTenantAccess('TEACHER', 'green-valley', 'city-school', true)).toThrow(ForbiddenException);
  });

  it('does not let a missing school association claim a tenant', () => {
    expect(() => assertTenantAccess('TEACHER', undefined, 'city-school', true)).toThrow(ForbiddenException);
  });

  it('normalizes tenant slugs before comparing them', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'Green-Valley', ' green-valley ', true)).not.toThrow();
  });

  it('allows platform super admins to access platform routes', () => {
    expect(() => assertTenantAccess('SUPER_ADMIN', undefined, 'green-valley')).not.toThrow();
  });

  it('does not constrain requests without a tenant context when it is optional', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', undefined)).not.toThrow();
  });

  it('rejects school API access when a required tenant context is missing', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', undefined, true)).toThrow(ForbiddenException);
  });
});
