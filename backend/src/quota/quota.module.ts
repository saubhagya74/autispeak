import { Global, Module } from '@nestjs/common';
import { BudgetService } from './budget.service.js';
import { QuotaService } from './quota.service.js';

@Global()
@Module({ providers: [QuotaService, BudgetService], exports: [QuotaService, BudgetService] })
export class QuotaModule {}
