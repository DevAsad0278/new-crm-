"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, ArrowRight, Eye, EyeOff, FlaskConical, ShieldCheck } from "lucide-react";
import { apiClient, ApiClientError } from "@/lib/api/client";
import { clearTenantCaches, queryKeys } from "@/lib/query/keys";
import { isDemoMode, tenantPath } from "@/lib/utils";
import { useUiStore } from "@/lib/store/ui-store";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/overlays";
import type { SessionUser } from "@/types/core";

const signInSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(4, "Password must be at least 4 characters."),
  rememberMe: z.boolean().optional(),
});

type SignInValues = z.infer<typeof signInSchema>;

const SEEDED_DEMO_HINTS = [
  { name: "Alex Morgan", email: "alex.morgan@example.com", role: "Owner (Northstar, Vertex, Meridian)" },
  { name: "Elena Vance", email: "elena.vance@example.com", role: "Platform Super Admin" },
  { name: "Sara Khan", email: "sara.khan@example.com", role: "LMS Trainer (Northstar)" },
  { name: "Daniel Brooks", email: "daniel.brooks@example.com", role: "HR & Payroll (Vertex)" },
  { name: "Noah Williams", email: "noah.williams@example.com", role: "CRM Sales (Meridian)" },
  { name: "Morgan Ellis", email: "morgan.ellis@example.com", role: "Staff Tasks Manager (Meridian)" },
];

export default function SignInPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const demo = isDemoMode();
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "", rememberMe: true },
  });

  const signInMutation = useMutation({
    mutationFn: (payload: { email: string; password: string }) =>
      apiClient.post<{ user: SessionUser }>("/api/v1/auth/sign-in", payload),
    onSuccess: (res) => {
      setServerError(null);
      clearTenantCaches(queryClient);
      queryClient.setQueryData(queryKeys.me, { user: res.user });
      addToast({
        title: `Signed in as ${res.user.name}`,
        description: res.user.isPlatformAdmin
          ? "Opening Platform Super Admin console."
          : `Entering ${res.user.memberships[0]?.name ?? "workspace"}.`,
        variant: "success",
      });
      if (res.user.isPlatformAdmin) {
        router.push("/platform");
      } else if (res.user.memberships[0]) {
        router.push(tenantPath(res.user.memberships[0].slug, "/workspace"));
      } else {
        router.push("/onboarding");
      }
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError("Unable to sign in right now. Please try again.");
      }
    },
  });

  const onSubmit = (values: SignInValues) => {
    setServerError(null);
    signInMutation.mutate({ email: values.email, password: values.password });
  };

  return (
    <div className="min-h-screen bg-background px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto mb-8 flex max-w-5xl items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-primary text-xs font-bold text-primary-foreground">
            VW
          </span>
          <span className="text-sm font-semibold text-foreground">Veridian Workspace</span>
        </Link>
        <Link href="/onboarding" className="text-xs font-medium text-primary hover:underline">
          New organization? Start onboarding
        </Link>
      </div>

      <div className={demo ? "mx-auto grid max-w-5xl gap-8 lg:grid-cols-12" : "mx-auto max-w-md"}>
        <div className={demo ? "lg:col-span-5" : ""}>
          <Card>
            <CardContent className="p-6 sm:p-7 space-y-5">
              <div>
                <h1 className="text-lg font-semibold text-foreground">Sign in to your workspace</h1>
                <p className="mt-1 text-xs text-muted-foreground">
                  Access is scoped to your organization memberships and verified server-side.
                </p>
              </div>

              {serverError && (
                <div role="alert" className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-danger-border bg-danger-soft p-3 text-xs text-danger">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{serverError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Work email</Label>
                  <Input id="email" type="email" autoComplete="email" {...register("email")} placeholder="alex.morgan@example.com" />
                  {errors.email && <p className="text-xs text-danger">{errors.email.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <Link href="/auth/forgot-password" className="text-[11px] font-medium text-primary hover:underline">
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      {...register("password")}
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="text-xs text-danger">{errors.password.message}</p>}
                </div>

                <div className="flex items-center gap-2">
                  <Checkbox
                    id="rememberMe"
                    defaultChecked
                    onCheckedChange={(v) => setValue("rememberMe", Boolean(v))}
                  />
                  <Label htmlFor="rememberMe" className="font-normal text-muted-foreground">
                    Keep session active on this trusted device
                  </Label>
                </div>

                <Button type="submit" className="w-full" loading={signInMutation.isPending}>
                  Sign in
                </Button>
              </form>

              <div className="flex items-center gap-2 border-t border-border pt-4 text-[11px] text-muted-foreground">
                <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                <span>Sessions use HttpOnly cookies. No secrets are stored in browser localStorage.</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {demo && (
          <div className="lg:col-span-7">
            <Card className="border-accent-border bg-surface">
              <CardContent className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="accent">
                      <FlaskConical className="h-3 w-3" />
                      DEMO ACCOUNTS
                    </Badge>
                    <span className="text-xs font-semibold text-foreground">
                      One-click persona access (fictional seed data)
                    </span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Seeded demo accounts all share password <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-foreground">Password123!</code>. Click any persona to sign in.
                </p>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {SEEDED_DEMO_HINTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={signInMutation.isPending}
                      onClick={() => {
                        setValue("email", acc.email);
                        setValue("password", "Password123!");
                        signInMutation.mutate({ email: acc.email, password: "Password123!" });
                      }}
                      className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3 text-left transition-colors hover:border-primary hover:bg-primary-soft/20 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-foreground">{acc.name}</span>
                        <p className="truncate text-[11px] font-medium text-primary">{acc.role}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{acc.email}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
