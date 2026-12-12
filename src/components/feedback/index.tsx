"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Info, RefreshCw, TriangleAlert, X } from "lucide-react";
import { ApiClientError } from "@/lib/api/client";
import { useUiStore } from "@/lib/store/ui-store";
import { Button } from "@/components/ui/button";
import { Skeleton, Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/overlays";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { toasts, dismissToast } = useUiStore();

  return (
    <>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const Icon =
            toast.variant === "success"
              ? CheckCircle2
              : toast.variant === "danger"
                ? AlertCircle
                : toast.variant === "warning"
                  ? TriangleAlert
                  : Info;
          const borderStyle =
            toast.variant === "success"
              ? "border-success-border bg-surface"
              : toast.variant === "danger"
                ? "border-danger-border bg-surface"
                : toast.variant === "warning"
                  ? "border-warning-border bg-surface"
                  : "border-border bg-surface";
          const iconColor =
            toast.variant === "success"
              ? "text-success"
              : toast.variant === "danger"
                ? "text-danger"
                : toast.variant === "warning"
                  ? "text-warning"
                  : "text-info";

          return (
            <div
              key={toast.id}
              role="status"
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-[var(--radius-md)] border p-3.5 shadow-[var(--shadow-md)]",
                borderStyle
              )}
            >
              <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", iconColor)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="rounded p-0.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed border-border-strong bg-surface-subtle px-6 py-12 text-center",
        className
      )}
    >
      {Icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-muted-foreground">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">{description}</p>
      {(action || secondaryAction) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  description = "We encountered an unexpected error while fetching these records.",
  error,
  onRetry,
  className,
}: {
  title?: string;
  description?: string;
  error?: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  const apiErr = error instanceof ApiClientError ? error : null;
  const resolvedTitle =
    apiErr?.code === "UNAUTHENTICATED"
      ? "Session expired or signed out"
      : apiErr?.code === "MODULE_NOT_SUBSCRIBED" || apiErr?.code === "MODULE_SUSPENDED"
        ? "Module not active in this workspace"
        : apiErr?.code === "ACCESS_DENIED"
          ? "Access denied"
          : title;
  const resolvedDescription = apiErr?.message ?? description;

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-danger-border bg-danger-soft/40 px-6 py-10 text-center",
        className
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-danger-soft text-danger">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-foreground">{resolvedTitle}</h3>
      <p className="mt-1 max-w-md text-xs text-muted-foreground">{resolvedDescription}</p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {apiErr?.code === "UNAUTHENTICATED" ? (
          <Button asChild size="sm">
            <Link href="/auth/sign-in">Sign in</Link>
          </Button>
        ) : apiErr?.code === "MODULE_NOT_SUBSCRIBED" || apiErr?.code === "MODULE_SUSPENDED" ? (
          <Button asChild variant="outline" size="sm">
            <Link href="/auth/sign-in">Switch Workspace</Link>
          </Button>
        ) : null}
        {onRetry && apiErr?.code !== "UNAUTHENTICATED" && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry request
          </Button>
        )}
      </div>
    </div>
  );
}

export function LoadingSkeleton({ variant = "dashboard" }: { variant?: "dashboard" | "table" | "detail" }) {
  if (variant === "table") {
    return (
      <Card>
        <CardContent className="space-y-3 pt-5">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-9 w-28" />
          </div>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (variant === "detail") {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 lg:col-span-2" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = false,
  requireReason = false,
  reasonLabel = "Reason / audit note",
  loading = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  requireReason?: boolean;
  reasonLabel?: string;
  loading?: boolean;
  onConfirm: (reason?: string) => void | Promise<void>;
}) {
  const [reason, setReason] = React.useState("");

  React.useEffect(() => {
    if (!open) setReason("");
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {requireReason && (
          <div className="mt-4 space-y-1.5">
            <Label htmlFor="confirm-reason">{reasonLabel}</Label>
            <Input
              id="confirm-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter justification for audit history..."
            />
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            loading={loading}
            disabled={requireReason && reason.trim().length < 3}
            onClick={() => onConfirm(requireReason ? reason.trim() : undefined)}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
