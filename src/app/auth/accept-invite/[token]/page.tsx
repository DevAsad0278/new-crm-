"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Building2, CheckCircle2 } from "lucide-react";
import { apiClient, ApiClientError } from "@/lib/api/client";
import { clearTenantCaches, queryKeys } from "@/lib/query/keys";
import { tenantPath } from "@/lib/utils";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { LoadingSkeleton } from "@/components/feedback";
import type { InvitationRecord } from "@/types/core";

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["invite", params.token],
    queryFn: () =>
      apiClient.get<{
        invitation: InvitationRecord;
        organizationName: string;
        organizationSlug: string;
      }>(`/api/v1/auth/invitations/${params.token}`),
  });

  const acceptMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{ ok: boolean; redirectSlug: string }>("/api/v1/auth/accept-invite", {
        token: params.token,
        name: fullName,
        password,
      }),
    onSuccess: (res) => {
      setSubmitError(null);
      clearTenantCaches(queryClient);
      queryClient.invalidateQueries({ queryKey: queryKeys.me });
      router.push(tenantPath(data?.organizationSlug ?? res.redirectSlug, "/workspace"));
    },
    onError: (err) => {
      setSubmitError(err instanceof ApiClientError ? err.message : "Failed to accept invitation.");
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-md py-16 px-4">
        <LoadingSkeleton variant="detail" />
      </div>
    );
  }

  if (error) {
    const msg = error instanceof ApiClientError ? error.message : "Invitation is no longer valid.";
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-warning-soft text-warning">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="text-base font-semibold text-foreground">Invitation unavailable</h1>
            <p className="text-xs text-muted-foreground">{msg}</p>
            <Button asChild variant="outline" size="sm">
              <Link href="/auth/sign-in">Go to Sign In</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const inv = data!.invitation;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardContent className="p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-primary-soft text-primary">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <Badge variant="primary">Workspace Invitation</Badge>
              <h1 className="mt-1 text-lg font-semibold text-foreground">
                Join {data?.organizationName}
              </h1>
              <p className="text-xs text-muted-foreground">
                Invited by <strong>{inv.invitedByName}</strong> as{" "}
                <strong>{inv.roles.join(", ")}</strong>
              </p>
            </div>
          </div>

          <div className="rounded-[var(--radius-sm)] border border-border bg-surface-subtle p-3 text-xs space-y-1">
            <p><span className="text-muted-foreground">Email:</span> <strong>{inv.email}</strong></p>
            {inv.department && <p><span className="text-muted-foreground">Department:</span> {inv.department}</p>}
          </div>

          <div className="space-y-3">
            {submitError && (
              <p role="alert" className="rounded-[var(--radius-sm)] border border-danger-border bg-danger-soft p-2.5 text-xs text-danger">
                {submitError}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="name">Your full name</Label>
              <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nadia Foster" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Create password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 8 characters" />
            </div>
            <Button
              className="w-full"
              loading={acceptMutation.isPending}
              disabled={!fullName.trim() || password.length < 8}
              onClick={() => acceptMutation.mutate()}
            >
              <CheckCircle2 className="h-4 w-4" />
              Accept Invitation & Enter Workspace
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
