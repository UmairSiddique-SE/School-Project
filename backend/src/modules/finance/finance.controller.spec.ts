import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { FinanceController } from './finance.controller';

describe('FinanceController accountant permissions', () => {
  it('allows accountants to manage school finance operations', () => {
    for (const handler of [
      FinanceController.prototype.createStructure,
      FinanceController.prototype.collectFee,
      FinanceController.prototype.getAccounts,
      FinanceController.prototype.createAccount,
      FinanceController.prototype.getSummary,
    ]) {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toContain('ACCOUNTANT');
    }
  });

  it('allows accountants to view fee structures and payment history', () => {
    expect(Reflect.getMetadata(ROLES_KEY, FinanceController.prototype.getStructures)).toContain('ACCOUNTANT');
    expect(Reflect.getMetadata(ROLES_KEY, FinanceController.prototype.getPayments)).toContain('ACCOUNTANT');
  });
});
