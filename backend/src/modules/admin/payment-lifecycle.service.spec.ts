import { PaymentLifecycleService } from './payment-lifecycle.service';

describe('PaymentLifecycleService renewal approval', () => {
  const createHarness = (requestStatus: string) => {
    const payment = {
      id: 'payment-1',
      schoolId: 'school-1',
      plan: 'PROFESSIONAL',
      amount: 3000,
      status: 'PENDING',
      school: { id: 'school-1', name: 'Example School', slug: 'example-school' },
    };
    const updatedPayment = {
      ...payment,
      status: 'APPROVED',
      school: { name: 'Example School', slug: 'example-school', isActive: true },
    };
    const tx = {
      onboardingPayment: {
        findUnique: jest.fn()
          .mockResolvedValueOnce(payment)
          .mockResolvedValueOnce(updatedPayment),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      platformPlan: {
        findUnique: jest.fn().mockResolvedValue({
          planKey: 'PROFESSIONAL',
          name: 'Professional',
          price: 3000,
          currency: 'PKR',
          period: 'per month',
          isActive: true,
        }),
      },
      schoolRequest: {
        findFirst: jest.fn().mockResolvedValue({ status: requestStatus }),
      },
      subscription: { update: jest.fn().mockResolvedValue({}) },
      school: { update: jest.fn().mockResolvedValue({}) },
      user: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest.fn((callback: (client: any) => unknown) => callback(tx)),
    };
    return { service: new PaymentLifecycleService(prisma as any), tx };
  };

  it('reactivates a previously approved school after its renewal payment is approved', async () => {
    const { service, tx } = createHarness('APPROVED');

    await service.approvePayment('payment-1');

    expect(tx.subscription.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { schoolId: 'school-1' },
      data: expect.objectContaining({ plan: 'PROFESSIONAL', status: 'ACTIVE', amount: 3000, currency: 'PKR' }),
    }));
    expect(tx.school.update).toHaveBeenCalledWith({
      where: { id: 'school-1' },
      data: { isActive: true },
    });
    expect(tx.user.updateMany).toHaveBeenCalledWith({
      where: { schoolId: 'school-1', role: 'SCHOOL_ADMIN', deletedAt: null },
      data: { isActive: true },
    });
  });

  it('keeps a new school locked until its pending registration request is approved', async () => {
    const { service, tx } = createHarness('PENDING');

    await service.approvePayment('payment-1');

    expect(tx.subscription.update).not.toHaveBeenCalled();
    expect(tx.school.update).not.toHaveBeenCalled();
    expect(tx.user.updateMany).not.toHaveBeenCalled();
  });
});
