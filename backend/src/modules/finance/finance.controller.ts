import { Controller, Get, Post, Body, Query, Param, UseGuards } from '@nestjs/common';
import { FinanceService } from './finance.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('structures')
  @Roles('SCHOOL_ADMIN', 'STUDENT', 'PARENT')
  getStructures(@CurrentUser() user: any) {
    return this.financeService.getFeeStructures(user.schoolId, user);
  }

  @Post('structures')
  @Roles('SCHOOL_ADMIN')
  createStructure(@CurrentUser() user: any, @Body() dto: any) {
    return this.financeService.createFeeStructure(user.schoolId, dto);
  }

  @Get('payments')
  @Roles('SCHOOL_ADMIN', 'STUDENT', 'PARENT')
  getPayments(@CurrentUser() user: any) {
    return this.financeService.getPaymentsForUser(user);
  }

  @Post('payments')
  @Roles('SCHOOL_ADMIN')
  collectFee(@CurrentUser() user: any, @Body() dto: any) {
    return this.financeService.collectFee(user.schoolId, dto);
  }

  @Get('accounts')
  @Roles('SCHOOL_ADMIN')
  getAccounts(@CurrentUser() user: any, @Query() query: any) {
    return this.financeService.getAccountEntries(user.schoolId, query);
  }

  @Post('accounts')
  @Roles('SCHOOL_ADMIN')
  createAccount(@CurrentUser() user: any, @Body() dto: any) {
    return this.financeService.createAccountEntry(user.schoolId, dto);
  }

  @Get('summary')
  @Roles('SCHOOL_ADMIN', 'ACCOUNTANT')
  getSummary(@CurrentUser() user: any, @Query() query: any) {
    return this.financeService.getFinanceSummary(user.schoolId, query);
  }

  @Get('students/:studentId/ledger')
  @Roles('SCHOOL_ADMIN', 'ACCOUNTANT', 'PARENT', 'STUDENT')
  getStudentLedger(@CurrentUser() user: any, @Param('studentId') studentId: string) {
    return this.financeService.getStudentFeeLedger(user.schoolId, studentId, user);
  }

  @Get('defaulters')
  @Roles('SCHOOL_ADMIN', 'ACCOUNTANT')
  getDefaulters(@CurrentUser() user: any, @Query('classId') classId?: string) {
    return this.financeService.getDefaulters(user.schoolId, classId);
  }

  @Get('reports/collection')
  @Roles('SCHOOL_ADMIN', 'ACCOUNTANT')
  getCollectionReport(
    @CurrentUser() user: any,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.financeService.getCollectionReport(user.schoolId, startDate, endDate);
  }

  @Post('payments/:id/partial')
  @Roles('SCHOOL_ADMIN', 'ACCOUNTANT')
  recordPartialPayment(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: { amount: number; method?: string; remarks?: string },
  ) {
    return this.financeService.recordPartialPayment(user.schoolId, id, dto);
  }
}
