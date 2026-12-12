import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { AuditModule } from './common/audit.service';
import { AuthGuard } from './common/auth.guard';
import { PrismaModule } from './prisma/prisma.service';
import { BillingModule } from './billing/billing.module';
import { CoreModule } from './core/core.module';
import { PlatformModule } from './platform/platform.module';
import { CrmModule } from './crm/crm.module';
import { EquipmentModule } from './equipment/equipment.module';
import { FinanceModule } from './finance/finance.module';
import { HrModule } from './hr/hr.module';
import { LmsModule } from './lms/lms.module';
import { PayrollModule } from './payroll/payroll.module';
import { ReceptionModule } from './reception/reception.module';
import { RecruitmentModule } from './recruitment/recruitment.module';
import { StaffTasksModule } from './staff-tasks/staff-tasks.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Global so every feature module can inject JwtService (auth guard + sign-in).
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        secret: c.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: `${c.get('SESSION_TTL_DAYS', '7')}d` },
      }),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 600 }]),
    PrismaModule,
    AuditModule,
    CoreModule,
    BillingModule,
    PlatformModule,
    HrModule,
    PayrollModule,
    CrmModule,
    RecruitmentModule,
    LmsModule,
    EquipmentModule,
    FinanceModule,
    ReceptionModule,
    StaffTasksModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
