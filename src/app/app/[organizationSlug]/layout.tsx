"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Ban } from "lucide-react";
import { apiClient, ApiClientError } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { WorkspaceProvider } from "@/components/shell/workspace-context";
import { TenantShell } from "@/components/shell";
import { AccessDenied, TenantNotFound } from "@/components/access";
import { ErrorState, LoadingSkeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { CurrentWorkspaceContext, SessionUser } from "@/types/core";

export default function TenantLayout({ children }: { children: React.ReactNode }) {
  const params = useParams<{ organizationSlug: string }>();
  const slug = params.organizationSlug;

  const meQuery = useQuery({
    queryKey: queryKeys.me,
    queryFn: () => apiClient.get<{ user: SessionUser }>("/api/v1/me"),
    retry: false,
  });

  const ctxQuery = useQuery({
    queryKey: queryKeys.org.context(slug),
    queryFn: () =>
      apiClient.get<CurrentWorkspaceContext>(`/api/v1/organizations/${slug}/context`),
    enabled: Boolean(meQuery.data?.user),
    retry: false,
  });

  if (meQuery.isLoading || (meQuery.data?.user && ctxQuery.isLoading)) {
    return (
      <div className="mx-auto max-w-6xl p-8">
        <LoadingSkeleton variant="dashboard" />
      </div>
    );
  }

  if (meQuery.error) {
    if (meQuery.error instanceof ApiClientError && meQuery.error.code === "UNAUTHENTICATED") {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
          <h1 className="text-lg font-semibold text-foreground">Sign in required</h1>
          <p className="max-w-md text-xs text-muted-foreground">
            Authenticate to access the <strong>{slug}</strong> organization workspace.
          </p>
          <Button asChild>
            <Link href="/auth/sign-in">Sign in</Link>
          </Button>
        </div>
      );
    }
    return <ErrorState error={meQuery.error} onRetry={() => meQuery.refetch()} />;
  }

  if (ctxQuery.error) {
    if (ctxQuery.error instanceof ApiClientError) {
      if (ctxQuery.error.code === "TENANT_NOT_FOUND") {
        return <TenantNotFound slug={slug} />;
      }
      if (ctxQuery.error.code === "ACCESS_DENIED") {
        return (
          <div className="p-6">
            <AccessDenied
              title="Membership required"
              description={`You do not have an active membership in "${slug}".`}
              backHref="/auth/sign-in"
            />
          </div>
        );
      }
    }
    return <ErrorState error={ctxQuery.error} onRetry={() => ctxQuery.refetch()} />;
  }

  const user = meQuery.data?.user;
  const ctx = ctxQuery.data;
  if (!user || !ctx) {
    return <TenantNotFound slug={slug} />;
  }

  if (ctx.organization.status === "suspended") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <Card className="max-w-md w-full border-danger-border">
          <CardContent className="p-7 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
              <Ban className="h-5 w-5" />
            </div>
            <h1 className="text-base font-semibold text-foreground">
              {ctx.organization.name} is suspended
            </h1>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Workspace access has been temporarily suspended. Contact billing or platform support to reactivate your tenant.
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href="/auth/sign-in">Switch Organization</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <WorkspaceProvider
      value={{
        ...ctx,
        user,
        refetchContext: () => ctxQuery.refetch(),
      }}
    >
      <TenantShell>{children}</TenantShell>
    </WorkspaceProvider>
  );
}
