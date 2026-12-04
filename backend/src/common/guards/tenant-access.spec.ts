import { ForbiddenException } from '@nestjs/common';
import { assertTenantAccess } from './tenant-access';

describe('assertTenantAccess', () => {
  it('allows a school account on its own tenant hostname', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', 'green-valley')).not.toThrow();
  });

  it('rejects a school account requesting another school tenant', () => {
    expect(() => assertTenantAccess('TEACHER', 'green-valley', 'city-school')).toThrow(ForbiddenException);
  });

  it('does not let a missing school association claim a tenant', () => {
    expect(() => assertTenantAccess('TEACHER', undefined, 'city-school')).toThrow(ForbiddenException);
  });

  it('allows platform super admins to access platform routes', () => {
    expect(() => assertTenantAccess('SUPER_ADMIN', undefined, 'green-valley')).not.toThrow();
  });

  it('does not constrain requests without a tenant context', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', undefined)).not.toThrow();
  });

  it('rejects school API access when a required tenant context is missing', () => {
    expect(() => assertTenantAccess('SCHOOL_ADMIN', 'green-valley', undefined, true)).toThrow(ForbiddenException);
  });
});
