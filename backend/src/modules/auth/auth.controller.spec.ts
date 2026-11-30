import { AuthController } from './auth.controller';

describe('AuthController refresh cookie security', () => {
  const authService = {
    login: jest.fn(),
    refreshToken: jest.fn(),
    logout: jest.fn(),
  };
  const pendingService = { verify: jest.fn(), resend: jest.fn() };
  const registrationService = { register: jest.fn() };
  let controller: AuthController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new AuthController(
      authService as any,
      pendingService as any,
      registrationService as any,
    );
  });

  it('sets an HttpOnly refresh cookie and strips refreshToken from login response', async () => {
    authService.login.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: { id: 'user-1', role: 'SCHOOL_ADMIN' },
    });
    const response = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    const result = await controller.login(
      { email: 'admin@school.test', password: 'password' },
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
    } as any;
    const response = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    await controller.logout({}, request, response);

    expect(authService.logout).toHaveBeenCalledWith('cookie-refresh');
    expect(response.clearCookie).toHaveBeenCalledWith(
      'schoolos_refresh',
      expect.objectContaining({ httpOnly: true, path: '/api/auth' }),
    );
  });
});
