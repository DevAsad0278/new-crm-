import { Global, Injectable, Module } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, TenantContext } from './decorators';

export interface AuditInput {
  organizationId?: string;
  organizationName?: string;
  actor: Pick<AuthUser, 'id' | 'name'>;
  actorRole: string;
  action: string; // e.g. "workspace.member.updated"
  target: string;
  outcome?: 'success' | 'denied' | 'failed';
  metadata?: Record<string, string | number | boolean>;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(i: AuditInput) {
    return this.prisma.auditEvent.create({
      data: {
        organizationId: i.organizationId,
        organizationName: i.organizationName,
        actorId: i.actor.id,
        actorName: i.actor.name,
        actorRole: i.actorRole,
        action: i.action,
        target: i.target,
        outcome: i.outcome ?? 'success',
        correlationId: `corr_${randomBytes(4).toString('hex')}`,
        metadata: i.metadata as any,
      },
    });
  }

  /** Convenience for tenant-scoped handlers. */
  logTenant(t: TenantContext, action: string, target: string, metadata?: Record<string, string | number | boolean>) {
    return this.log({
      organizationId: t.org.id,
      organizationName: t.org.name,
      actor: t.user,
      actorRole: t.membership.roles[0] ?? 'Member',
      action,
      target,
      metadata,
    });
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
