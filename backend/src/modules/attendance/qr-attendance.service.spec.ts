import { QrAttendanceService } from './qr-attendance.service';

describe('QrAttendanceService', () => {
  const prisma: any = { qrAttendanceCredential: { findFirst: jest.fn() } };
  let service: QrAttendanceService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new QrAttendanceService(prisma);
  });

  it('rejects an empty QR token before database access', async () => {
    await expect(service.recordScan('school-1', { id: 'user-1', role: 'SCHOOL_ADMIN' }, { qrToken: ' ' })).rejects.toThrow('QR token is required');
    expect(prisma.qrAttendanceCredential.findFirst).not.toHaveBeenCalled();
  });

  it('rejects unsupported scan modes before database access', async () => {
    await expect(service.recordScan('school-1', { id: 'user-1', role: 'SCHOOL_ADMIN' }, {
      qrToken: 'valid-looking-token',
      mode: 'INVALID' as any,
    })).rejects.toThrow('Scan mode must be GATE or CLASSROOM');
    expect(prisma.qrAttendanceCredential.findFirst).not.toHaveBeenCalled();
  });
});
