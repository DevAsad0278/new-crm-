"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/formatting";
import { AuditTimeline, DetailPanel, PageHeader, StatusBadge } from "@/components/data-display";
import { ErrorState, LoadingSkeleton } from "@/components/feedback";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import type {
  AuditEvent,
  BillingInvoice,
  OrganizationSummary,
  OrgMemberRecord,
  SubscriptionDetail,
} from "@/types/core";

export default function PlatformOrgDetailPage() {
  const params = useParams<{ organizationId: string }>();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.platform.organizationDetail(params.organizationId),
    queryFn: () =>
      apiClient.get<{
        organization: OrganizationSummary;
        subscription: SubscriptionDetail;
        invoices: BillingInvoice[];
        members: OrgMemberRecord[];
        auditEvents: AuditEvent[];
      }>(`/api/v1/platform/organizations/${params.organizationId}`),
  });

  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState onRetry={() => refetch()} />;

  const { organization: org, subscription: sub, invoices, members, auditEvents } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={org.name}
        description={`${org.industry} · ${org.country} · Slug: ${org.slug}`}
        breadcrumbs={[
          { label: "Platform", href: "/platform" },
          { label: "Organizations", href: "/platform/organizations" },
          { label: org.name },
        ]}
        badge={<StatusBadge status={org.status} />}
      />

      <div className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-accent-border bg-accent-soft px-4 py-2.5 text-xs text-accent-foreground">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>
          <strong>Audited Platform Support View:</strong> Viewing tenant metadata only. Silent user impersonation is disabled.
        </span>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="subscription">Subscription & Invoices</TabsTrigger>
          <TabsTrigger value="modules">Enabled Modules & Usage</TabsTrigger>
          <TabsTrigger value="members">Members (Support View)</TabsTrigger>
          <TabsTrigger value="audit">Audit Events</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 lg:grid-cols-2">
          <DetailPanel
            title="Organization Metadata"
            items={[
              { label: "Organization ID", value: <span className="font-mono">{org.id}</span> },
              { label: "Owner", value: `${org.ownerName} (${org.ownerEmail})` },
              { label: "Timezone & Currency", value: `${org.timezone} · ${org.currency}` },
              { label: "Created", value: formatDate(org.createdAt) },
              { label: "Last Activity", value: formatDateTime(org.lastActivityAt, org.timezone) },
            ]}
          />
          <DetailPanel
            title="Capacity & Usage"
            items={[
              { label: "Seats Used", value: `${org.seatCount} / ${org.seatLimit}` },
              { label: "Storage Used", value: `${org.storageUsedGb} GB / ${org.storageLimitGb} GB` },
              ...(org.studentLimit
                ? [{ label: "LMS Students", value: `${org.studentCount ?? 0} / ${org.studentLimit}` }]
                : []),
            ]}
          />
        </TabsContent>

        <TabsContent value="subscription" className="space-y-4">
          <DetailPanel
            title="Active Subscription"
            items={[
              { label: "Plan", value: sub.planName },
              { label: "Status", value: <StatusBadge status={sub.status} /> },
              { label: "Billing Interval", value: sub.billingInterval },
              { label: "Monthly Total", value: formatCurrency(sub.monthlyTotal, sub.currency) },
              { label: "Period End", value: formatDate(sub.currentPeriodEnd) },
            ]}
          />
          <Card>
            <CardHeader>
              <CardTitle>Historical Invoices (Read-Only)</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {invoices.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-foreground">{inv.invoiceNumber}</p>
                    <p className="text-muted-foreground">{inv.description}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-medium tabular-nums">{formatCurrency(inv.amount, inv.currency)}</span>
                    <StatusBadge status={inv.status} />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="modules">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sub.modules.map((m) => (
              <Card key={m.module}>
                <CardContent className="flex items-center justify-between p-4">
                  <span className="text-sm font-semibold uppercase text-foreground">{m.module.replace("_", " ")}</span>
                  <StatusBadge status={m.status} />
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="members">
          <Card>
            <CardContent className="divide-y divide-border p-4">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-medium text-foreground">{m.name}</p>
                    <p className="text-muted-foreground">{m.email} · {m.department}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {m.roles.map((r) => (
                      <Badge key={r} variant="neutral">{r}</Badge>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit">
          <Card>
            <CardContent className="p-5">
              <AuditTimeline
                events={auditEvents.map((a) => ({
                  id: a.id,
                  actor: `${a.actorName} (${a.actorRole})`,
                  summary: `${a.action} → ${a.target}`,
                  timestamp: formatDateTime(a.timestamp),
                  correlationId: a.correlationId,
                }))}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
