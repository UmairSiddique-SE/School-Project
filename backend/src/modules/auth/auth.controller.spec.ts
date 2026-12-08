import { AuthController } from './auth.controller';

describe('AuthController refresh cookie security', () => {
  const authService = {
    login: jest.fn(),
    changePassword: jest.fn(),
    refreshToken: jest.fn(),
    logout: jest.fn(),
  };
  const pendingService = { verify: jest.fn(), resend: jest.fn() };
  const registrationService = { register: jest.fn() };
  const originalEnvironment = {
    apiPrefix: process.env.API_PREFIX,
    corsOrigins: process.env.CORS_ORIGINS,
    jwtRefreshExpiration: process.env.JWT_REFRESH_EXPIRATION,
    nodeEnv: process.env.NODE_ENV,
  };
  let controller: AuthController;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.API_PREFIX = 'api';
    process.env.CORS_ORIGINS = 'http://localhost:5173';
    process.env.JWT_REFRESH_EXPIRATION = '7d';
    process.env.NODE_ENV = 'test';
    controller = new AuthController(
      authService as any,
      pendingService as any,
      registrationService as any,
    );
  });

  afterAll(() => {
    const restore = (key: string, value: string | undefined) => {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    };
    restore('API_PREFIX', originalEnvironment.apiPrefix);
    restore('CORS_ORIGINS', originalEnvironment.corsOrigins);
    restore('JWT_REFRESH_EXPIRATION', originalEnvironment.jwtRefreshExpiration);
    restore('NODE_ENV', originalEnvironment.nodeEnv);
  });

  it('sets an HttpOnly refresh cookie and strips refreshToken from login response', async () => {
    authService.login.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: { id: 'user-1', role: 'SCHOOL_ADMIN' },
    });
    const request = { headers: {}, get: () => undefined } as any;
    const response = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    const result = await controller.login(
      { email: 'admin@school.test', password: 'password' },
      request,
      response,
    );

    expect(response.cookie).toHaveBeenCalledWith(
      'schoolos_refresh',
      'refresh-token',
      expect.objectContaining({ httpOnly: true, path: '/api/auth' }),
    );
    expect(result).not.toHaveProperty('refreshToken');
  });

  it('reads the HttpOnly cookie during refresh and strips the rotated token', async () => {
    authService.refreshToken.mockResolvedValue({
      accessToken: 'next-access',
      refreshToken: 'next-refresh',
    });
    const request = {
      headers: { cookie: 'other=value; schoolos_refresh=cookie-refresh' },
      get: (name: string) => name === 'origin' ? 'http://localhost:5173' : undefined,
    } as any;
    const response = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    const result = await controller.refresh(
      {},
      request,
      response,
    );

    expect(authService.refreshToken).toHaveBeenCalledWith('cookie-refresh');
    expect(response.cookie).toHaveBeenCalledWith(
      'schoolos_refresh',
      'next-refresh',
      expect.objectContaining({ httpOnly: true }),
    );
    expect(result).not.toHaveProperty('refreshToken');
  });

  it('clears the refresh cookie on logout', async () => {
    authService.logout.mockResolvedValue({ message: 'Logged out successfully' });
    const request = {
      headers: { cookie: 'schoolos_refresh=cookie-refresh' },
      get: (name: string) => name === 'origin' ? 'http://localhost:5173' : undefined,
    } as any;
    const response = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    await controller.logout({}, request, response);

    expect(authService.logout).toHaveBeenCalledWith('cookie-refresh');
    expect(response.clearCookie).toHaveBeenCalledWith(
      'schoolos_refresh',
      expect.objectContaining({ httpOnly: true, path: '/api/auth' }),
    );
  });

  it('rejects refresh-cookie requests from an untrusted origin', async () => {
    const request = {
      headers: { cookie: 'schoolos_refresh=cookie-refresh' },
      get: (name: string) => name === 'origin' ? 'https://attacker.example' : undefined,
    } as any;
    const response = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    await expect(controller.refresh({}, request, response)).rejects.toMatchObject({
      status: 403,
    });
    expect(authService.refreshToken).not.toHaveBeenCalled();
  });

  it('uses the configured API prefix and production cookie flags', async () => {
    process.env.API_PREFIX = '/v2/';
    process.env.JWT_REFRESH_EXPIRATION = '2h';
    process.env.NODE_ENV = 'production';
    authService.login.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: { id: 'user-1', role: 'SCHOOL_ADMIN' },
    });
    const request = { headers: {}, get: () => undefined } as any;
    const response = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    await controller.login(
      { email: 'admin@school.test', password: 'password' },
      request,
      response,
    );

    expect(response.cookie).toHaveBeenCalledWith(
      'schoolos_refresh',
      'refresh-token',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/v2/auth',
        maxAge: 2 * 60 * 60 * 1000,
      }),
    );
    expect(response.cookie.mock.calls[0][2]).not.toHaveProperty('domain');
  });
  it('allows a student to complete the authenticated first-login password change', async () => {
    authService.changePassword.mockResolvedValue({ message: 'Password changed successfully. Please sign in again.' });
    const result = await controller.changePassword(
      { id: 'student-1', role: 'STUDENT' },
      { currentPassword: 'temporary-password', newPassword: 'NewSecurePassword123' } as any,
    );
    expect(authService.changePassword).toHaveBeenCalledWith('student-1', expect.objectContaining({
      currentPassword: 'temporary-password',
      newPassword: 'NewSecurePassword123',
    }));
    expect(result.message).toContain('Password changed successfully');
  });

});
