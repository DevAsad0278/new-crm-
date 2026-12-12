import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardContent className="p-7 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <MailCheck className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold text-foreground">Verify your email address</h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            We sent a verification link to your work email. Confirming your address activates organization creation and session recovery.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Button asChild>
              <Link href="/onboarding">Continue to Organization Onboarding</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/auth/sign-in">Back to Sign In</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
