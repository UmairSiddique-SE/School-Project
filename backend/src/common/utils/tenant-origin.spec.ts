import { isAllowedSchoolOrigin, isReservedSchoolSubdomain } from './tenant-origin';

describe('isReservedSchoolSubdomain', () => {
  it('reserves platform-owned DNS labels case-insensitively', () => {
    for (const slug of ['api', 'www', 'admin', 'app', 'mail', 'support', 'help', 'portal', 'login', 'super-admin', 'API']) {
      expect(isReservedSchoolSubdomain(slug)).toBe(true);
    }
    expect(isReservedSchoolSubdomain('green-valley')).toBe(false);
  });
});

describe('isAllowedSchoolOrigin', () => {
  const configured = ['https://schoolos.click', 'http://localhost:5173'];

  it('allows explicitly configured frontend origins', () => {
    expect(isAllowedSchoolOrigin('https://schoolos.click', configured, 'schoolos.click')).toBe(true);
    expect(isAllowedSchoolOrigin('http://localhost:5173', configured, 'schoolos.click')).toBe(true);
  });

  it('allows a single school subdomain over HTTPS', () => {
    expect(isAllowedSchoolOrigin('https://green-valley.schoolos.click', configured, 'schoolos.click')).toBe(true);
  });

  it('rejects insecure, nested, reserved, and unrelated origins', () => {
    for (const origin of [
      'http://green-valley.schoolos.click',
      'https://a.green-valley.schoolos.click',
      'https://api.schoolos.click',
      'https://admin.schoolos.click',
      'https://attacker.example.com',
    ]) {
      expect(isAllowedSchoolOrigin(origin, configured, 'schoolos.click')).toBe(false);
    }
  });

  it('rejects unexpected ports and credentials', () => {
    expect(isAllowedSchoolOrigin('https://green-valley.schoolos.click:8443', configured, 'schoolos.click')).toBe(false);
    expect(isAllowedSchoolOrigin('https://user:pass@green-valley.schoolos.click', configured, 'schoolos.click')).toBe(false);
  });
});
