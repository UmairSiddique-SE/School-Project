import { WhatsAppCloudService } from './whatsapp-cloud.service';

describe('WhatsAppCloudService token protection', () => {
  const prisma: any = { whatsAppConfig: { findUnique: jest.fn(), upsert: jest.fn() } };
  const secret = 'test-only-random-encryption-secret-with-more-than-32-chars';
  let service: WhatsAppCloudService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new WhatsAppCloudService(prisma, { get: (key: string) => key === 'WHATSAPP_TOKEN_ENCRYPTION_KEY' ? secret : undefined } as any);
  });

  it('encrypts access tokens before persisting and never returns the token', async () => {
    prisma.whatsAppConfig.findUnique.mockResolvedValue(null);
    prisma.whatsAppConfig.upsert.mockImplementation(async ({ create }: any) => ({ ...create, id: 'config-1' }));
    const result = await service.setSchoolConfig('school-1', {
      phoneNumberId: '123456789',
      accessToken: 'meta-secret-token-longer-than-20',
      isEnabled: true,
    });
    const stored = prisma.whatsAppConfig.upsert.mock.calls[0][0].create.accessToken;
    expect(stored).not.toBe('meta-secret-token-longer-than-20');
    expect(stored.startsWith('v1.')).toBe(true);
    expect((service as any).decryptToken(stored)).toBe('meta-secret-token-longer-than-20');
    expect(result).toEqual({
      schoolId: 'school-1',
      isEnabled: true,
      hasPhoneNumberId: true,
      hasAccessToken: true,
      encryptionReady: true,
    });
    expect(JSON.stringify(result)).not.toContain('meta-secret-token-longer-than-20');
  });
});
