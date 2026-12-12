"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiClient, ApiClientError } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { PlatformShell } from "@/components/shell";
import { LoadingSkeleton, ErrorState } from "@/components/feedback";
import { AccessDenied } from "@/components/access";
import { Button } from "@/components/ui/button";
import type { SessionUser } from "@/types/core";

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.me,
    queryFn: () => apiClient.get<{ user: SessionUser }>("/api/v1/me"),
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl p-8">
        <LoadingSkeleton variant="dashboard" />
      </div>
    );
  }

  if (error) {
    if (error instanceof ApiClientError && error.code === "UNAUTHENTICATED") {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
          <h1 className="text-lg font-semibold text-foreground">Platform Super Admin sign-in required</h1>
          <p className="max-w-md text-xs text-muted-foreground">
            Sign in with a Platform Super Admin account (such as Elena Vance in Demo Accounts) to enter the platform console.
          </p>
          <Button asChild>
            <Link href="/auth/sign-in">Sign in</Link>
          </Button>
        </div>
      );
    }
    return <ErrorState error={error} onRetry={() => refetch()} />;
  }

  const user = data?.user;
  if (!user || !user.isPlatformAdmin) {
    return (
      <div className="min-h-screen bg-background p-6">
        <AccessDenied
          title="Platform Super Admin access required"
          description="Tenant Company Owners and organization members cannot access /platform. Sign in with a platform operator account."
          backHref={user?.memberships[0] ? `/app/${user.memberships[0].slug}/workspace` : "/auth/sign-in"}
        />
      </div>
    );
  }

  return <PlatformShell user={user}>{children}</PlatformShell>;
}
