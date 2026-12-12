"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { apiClient, ApiClientError } from "@/lib/api/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

const schema = z
  .object({
    password: z.string().min(10, "Password must be at least 10 characters."),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [done, setDone] = React.useState(false);
  const [expiredError, setExpiredError] = React.useState<string | null>(null);
  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  const pw = watch("password") ?? "";
  const policyChecks = [
    { label: "At least 10 characters", ok: pw.length >= 10 },
    { label: "Includes uppercase & lowercase", ok: /[A-Z]/.test(pw) && /[a-z]/.test(pw) },
    { label: "Includes a number or symbol", ok: /[0-9!@#$%^&*]/.test(pw) },
  ];

  const onSubmit = async (values: z.infer<typeof schema>) => {
    setExpiredError(null);
    if (!token) {
      setExpiredError("Missing password reset token. Request a new reset link.");
      return;
    }
    try {
      await apiClient.post("/api/v1/auth/reset-password", { token, password: values.password });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiClientError) setExpiredError(err.message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardContent className="p-6 space-y-4">
          <h1 className="text-lg font-semibold text-foreground">Set new password</h1>
          {expiredError && (
            <div className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-danger-border bg-danger-soft p-3 text-xs text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{expiredError}</span>
            </div>
          )}
          {done ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-success-border bg-success-soft p-3 text-xs text-success">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Your password has been updated. You can now sign in.</span>
              </div>
              <Button asChild className="w-full">
                <Link href="/auth/sign-in">Continue to Sign In</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="password">New password</Label>
                <Input id="password" type="password" {...register("password")} />
                {errors.password && <p className="text-xs text-danger">{errors.password.message}</p>}
              </div>
              <ul className="space-y-1 rounded-[var(--radius-sm)] border border-border bg-surface-subtle p-3 text-[11px]">
                {policyChecks.map((c) => (
                  <li key={c.label} className={c.ok ? "text-success font-medium" : "text-muted-foreground"}>
                    {c.ok ? "✓" : "○"} {c.label}
                  </li>
                ))}
              </ul>
              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <Input id="confirmPassword" type="password" {...register("confirmPassword")} />
                {errors.confirmPassword && <p className="text-xs text-danger">{errors.confirmPassword.message}</p>}
              </div>
              <Button type="submit" className="w-full" loading={isSubmitting}>
                Update password
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <React.Suspense fallback={null}>
      <ResetPasswordContent />
    </React.Suspense>
  );
}
