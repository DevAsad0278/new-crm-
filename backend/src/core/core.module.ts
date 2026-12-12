import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OverviewStatsService } from './overview-stats.service';
import { WorkspaceController } from './workspace.controller';
import { WorkspaceService } from './workspace.service';

@Module({
  controllers: [AuthController, WorkspaceController],
  providers: [AuthService, WorkspaceService, OverviewStatsService],
  exports: [OverviewStatsService],
})
export class CoreModule {}
