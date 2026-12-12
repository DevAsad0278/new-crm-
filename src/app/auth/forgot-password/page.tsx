"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

const schema = z.object({
  email: z.string().email("Enter a valid email address."),
});

export default function ForgotPasswordPage() {
  const [message, setMessage] = React.useState<string | null>(null);
  const [devResetToken, setDevResetToken] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: z.infer<typeof schema>) => {
    const res = await apiClient.post<{ ok: boolean; message: string; devResetToken?: string }>(
      "/api/v1/auth/forgot-password",
      values
    );
    setMessage(res.message);
    setDevResetToken(res.devResetToken ?? null);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardContent className="p-6 space-y-4">
          <div>
            <h1 className="text-lg font-semibold text-foreground">Reset your password</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Enter your account email. We never disclose whether an address is registered.
            </p>
          </div>
          {message ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-success-border bg-success-soft p-3 text-xs text-success">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{message}</span>
              </div>
              <div className="flex justify-between text-xs">
                {devResetToken ? (
                  <Link
                    href={`/auth/reset-password?token=${encodeURIComponent(devResetToken)}`}
                    className="font-medium text-primary hover:underline"
                  >
                    Continue to reset password
                  </Link>
                ) : (
                  <span />
                )}
                <Link href="/auth/sign-in" className="text-muted-foreground hover:text-foreground">
                  Back to sign in
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Work email</Label>
                <Input id="email" type="email" {...register("email")} placeholder="alex.morgan@example.com" />
                {errors.email && <p className="text-xs text-danger">{errors.email.message}</p>}
              </div>
              <Button type="submit" className="w-full" loading={isSubmitting}>
                Send reset instructions
              </Button>
              <div className="text-center">
                <Link href="/auth/sign-in" className="text-xs text-muted-foreground hover:text-foreground">
                  Return to sign in
                </Link>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
