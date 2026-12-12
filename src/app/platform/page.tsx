"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, Building2, CreditCard, DollarSign, Users } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { ChartCard, PageHeader, StatCard, StatusBadge } from "@/components/data-display";
import { ErrorState, LoadingSkeleton } from "@/components/feedback";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { BillingInvoice, OrganizationSummary } from "@/types/core";

interface PlatformOverviewResponse {
  kpis: {
    totalOrganizations: number;
    activeSubscriptions: number;
    trialingSubscriptions: number;
    suspendedOrganizations: number;
    mrr: number;
    arr: number;
    activeUsers: number;
    failedPayments: number;
  };
  moduleAdoption: { module: string; count: number }[];
  recentSignups: OrganizationSummary[];
  failedInvoices: BillingInvoice[];
}

export default function PlatformOverviewPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.platform.overview,
    queryFn: () => apiClient.get<PlatformOverviewResponse>("/api/v1/platform/overview"),
  });

  if (isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Overview"
        description="SaaS operator telemetry across tenant subscriptions, server-calculated recurring revenue, and payment health."
        actions={
          <Button asChild size="sm">
            <Link href="/platform/organizations">Manage Organizations</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Organizations"
          value={data.kpis.totalOrganizations}
          hint={`${data.kpis.suspendedOrganizations} suspended`}
          icon={Building2}
        />
        <StatCard
          label="Monthly Recurring Revenue"
          value={formatCurrency(data.kpis.mrr, "USD")}
          hint={`ARR: ${formatCurrency(data.kpis.arr, "USD")} (server-calculated)`}
          trend={`${data.kpis.activeSubscriptions} active`}
          trendTone="success"
          icon={DollarSign}
        />
        <StatCard
          label="Active Platform Users"
          value={data.kpis.activeUsers}
          hint={`${data.kpis.trialingSubscriptions} orgs in trial`}
          icon={Users}
        />
        <StatCard
          label="Failed Payments"
          value={data.kpis.failedPayments}
          hint="Requires billing follow-up"
          trend={data.kpis.failedPayments > 0 ? "Action needed" : "Healthy"}
          trendTone={data.kpis.failedPayments > 0 ? "danger" : "success"}
          icon={CreditCard}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartCard title="Module Adoption Across Tenants" description="Active & trialing module entitlements by tenant">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.moduleAdoption}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6DF" vertical={false} />
                <XAxis dataKey="module" tick={{ fontSize: 11, fill: "#55625C" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#55625C" }} />
                <Tooltip />
                <Bar dataKey="count" fill="#144334" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Failed Payments Queue</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.failedInvoices.length === 0 ? (
                <p className="text-xs text-muted-foreground">No failed subscription invoices.</p>
              ) : (
                data.failedInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-[var(--radius-sm)] border border-danger-border bg-danger-soft/40 p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-foreground">{inv.invoiceNumber}</p>
                      <p className="text-muted-foreground">{inv.description}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-danger tabular-nums">
                        {formatCurrency(inv.amount, inv.currency)}
                      </p>
                      <StatusBadge status={inv.status} />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Tenant Signups</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {data.recentSignups.map((org) => (
                <Link
                  key={org.id}
                  href={`/platform/organizations/${org.id}`}
                  className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 hover:bg-surface-subtle"
                >
                  <div>
                    <p className="text-xs font-semibold text-foreground">{org.name}</p>
                    <p className="text-[11px] text-muted-foreground">{org.industry} · {org.country}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {formatDate(org.createdAt)}
                    </span>
                    <StatusBadge status={org.status} />
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface px-4 py-3 text-xs text-muted-foreground">
        <AlertTriangle className="h-4 w-4 text-accent" />
        <span>
          Platform notices: All support access into tenant workspaces is explicitly audited and never silently impersonates tenant users.
        </span>
      </div>
    </div>
  );
}
