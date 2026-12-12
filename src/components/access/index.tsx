"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Lock, PackageX, ShieldAlert, Sparkles } from "lucide-react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { getEntitlement, getModuleDefinition, isEntitlementUsable } from "@/lib/entitlements";
import { hasAnyPermission, hasPermission } from "@/lib/permissions";
import { tenantPath } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/card";
import type { ModuleKey } from "@/types/core";

export function AccessDenied({
  title = "Access denied",
  description = "Your role in this organization does not include permission to view or modify this resource.",
  backHref,
}: {
  title?: string;
  description?: string;
  backHref?: string;
}) {
  return (
    <Card className="mx-auto my-8 max-w-xl">
      <CardContent className="flex flex-col items-center px-6 py-10 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <Badge variant="danger" className="mb-2">
          403 · Permission Required
        </Badge>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">{description}</p>
        {backHref && (
          <Button asChild variant="outline" size="sm" className="mt-5">
            <Link href={backHref}>Return to workspace overview</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function ModuleNotSubscribed({
  moduleKey,
  organizationSlug,
  statusLabel,
  canManageBilling,
}: {
  moduleKey: ModuleKey;
  organizationSlug: string;
  statusLabel?: string;
  canManageBilling: boolean;
}) {
  const def = getModuleDefinition(moduleKey);

  return (
    <Card className="mx-auto my-8 max-w-2xl">
      <CardContent className="p-6 sm:p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-accent-border bg-accent-soft text-accent-foreground">
            <PackageX className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent">
                {statusLabel ? `Entitlement: ${statusLabel}` : "Module Not Subscribed"}
              </Badge>
              <span className="text-xs text-muted-foreground">{def.category}</span>
            </div>
            <h2 className="mt-2 text-lg font-semibold text-foreground">{def.name} is not active in this workspace</h2>
            <p className="mt-1 text-sm text-muted-foreground">{def.description}</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {def.includedFeatures.map((feat) => (
                <div key={feat} className="flex items-center gap-2 text-xs text-foreground">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              {canManageBilling ? (
                <Button asChild>
                  <Link href={tenantPath(organizationSlug, "/subscription")}>
                    Configure Subscription & Add Module
                  </Link>
                </Button>
              ) : (
                <Button asChild variant="outline">
                  <Link href={tenantPath(organizationSlug, "/modules")}>
                    View Subscribed Modules
                  </Link>
                </Button>
              )}
              <Button asChild variant="ghost">
                <Link href={tenantPath(organizationSlug, "/workspace")}>Back to Workspace</Link>
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function TenantNotFound({ slug }: { slug?: string }) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <CardContent className="flex flex-col items-center p-8 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-warning-soft text-warning">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-base font-semibold text-foreground">Workspace not found</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {slug
              ? `The organization "${slug}" does not exist, was deleted, or you do not have an active membership.`
              : "This organization workspace could not be resolved."}
          </p>
          <div className="mt-5 flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/auth/sign-in">Switch Account</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/">Return Home</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function useCanAccessModule(
  moduleKey: ModuleKey,
  requiredPermissions?: string[]
): boolean {
  const { membership, entitlements } = useWorkspace();
  const entitlement = getEntitlement(entitlements, moduleKey);
  if (!entitlement || !isEntitlementUsable(entitlement.status)) {
    return false;
  }
  const def = getModuleDefinition(moduleKey);
  const permsToCheck = requiredPermissions ?? def.readPermissions;
  return hasAnyPermission(membership, permsToCheck);
}

export function ModuleAccessGuard({
  moduleKey,
  requiredPermissions,
  children,
}: {
  moduleKey: ModuleKey;
  requiredPermissions?: string[];
  children: React.ReactNode;
}) {
  const { organization, membership, entitlements } = useWorkspace();
  const entitlement = getEntitlement(entitlements, moduleKey);
  const canManageBilling = hasPermission(membership, "workspace.subscription.manage");

  if (!entitlement || !isEntitlementUsable(entitlement.status)) {
    return (
      <ModuleNotSubscribed
        moduleKey={moduleKey}
        organizationSlug={organization.slug}
        statusLabel={entitlement?.status}
        canManageBilling={canManageBilling}
      />
    );
  }

  const def = getModuleDefinition(moduleKey);
  const permsToCheck = requiredPermissions ?? def.readPermissions;
  if (!hasAnyPermission(membership, permsToCheck)) {
    return (
      <AccessDenied
        title={`No access to ${def.name}`}
        description="Your organization subscribes to this module, but your assigned roles do not include permission to open this area."
        backHref={tenantPath(organization.slug, "/workspace")}
      />
    );
  }

  return (
    <>
      {entitlement.status === "trialing" && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-accent-border bg-accent-soft px-4 py-2 text-xs text-accent-foreground">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              <strong>{def.shortName} Trial Active</strong>
              {entitlement.trialEndsAt ? ` — ends ${entitlement.trialEndsAt}` : ""}.
            </span>
          </div>
          {canManageBilling && (
            <Link
              href={tenantPath(organization.slug, "/subscription")}
              className="font-medium underline underline-offset-2"
            >
              Manage plan
            </Link>
          )}
        </div>
      )}
      {entitlement.status === "past_due" && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-warning-border bg-warning-soft px-4 py-2 text-xs text-warning">
          <span>
            <strong>Billing notice:</strong> Subscription payment is past due. Grace access is active.
          </span>
          {canManageBilling && (
            <Link
              href={tenantPath(organization.slug, "/billing")}
              className="font-medium underline underline-offset-2"
            >
              Review invoices
            </Link>
          )}
        </div>
      )}
      {children}
    </>
  );
}

export function PermissionGuard({
  permission,
  anyOf,
  fallback = null,
  mode = "inline",
  children,
}: {
  permission?: string;
  anyOf?: string[];
  fallback?: React.ReactNode;
  mode?: "inline" | "page";
  children: React.ReactNode;
}) {
  const { organization, membership } = useWorkspace();
  const allowed = permission
    ? hasPermission(membership, permission)
    : anyOf
      ? hasAnyPermission(membership, anyOf)
      : true;

  if (!allowed) {
    if (mode === "page") {
      return <AccessDenied backHref={tenantPath(organization.slug, "/workspace")} />;
    }
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
