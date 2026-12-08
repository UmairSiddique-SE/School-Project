import { buildSchoolPortalUrls } from './school-portal-url.util';

describe('buildSchoolPortalUrls', () => {
  it('uses the school wildcard subdomain for production public and login links', () => {
    expect(buildSchoolPortalUrls('Green-Valley', 'https://schoolos.click', 'schoolos.click')).toEqual({
      schoolUrl: 'https://green-valley.schoolos.click',
      loginPath: '/school-login/green-valley',
      loginUrl: 'https://green-valley.schoolos.click/school-login/green-valley',
    });
  });

  it('uses the www platform root as a valid production root', () => {
    expect(buildSchoolPortalUrls('green-valley', 'https://www.schoolos.click/', 'schoolos.click').schoolUrl)
      .toBe('https://green-valley.schoolos.click');
  });

  it('keeps path-based links on preview deployments', () => {
    expect(buildSchoolPortalUrls('green-valley', 'https://school-project-preview.vercel.app/', 'schoolos.click')).toEqual({
      schoolUrl: 'https://school-project-preview.vercel.app/school/green-valley',
      loginPath: '/school-login/green-valley',
      loginUrl: 'https://school-project-preview.vercel.app/school-login/green-valley',
    });
  });
});
