"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { MarketingFooter, MarketingHeader } from "@/components/shell/marketing-chrome";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectNative, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/card";

const contactSchema = z.object({
  fullName: z.string().min(2, "Enter your full name."),
  workEmail: z.string().email("Enter a valid work email address."),
  organization: z.string().min(2, "Enter your organization name."),
  teamSize: z.string().min(1),
  message: z.string().min(10, "Tell us a little about your modules and timeline."),
});

type ContactValues = z.infer<typeof contactSchema>;

export default function ContactPage() {
  const [submitted, setSubmitted] = React.useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { teamSize: "50-200" },
  });

  const onSubmit = async () => {
    await new Promise((r) => setTimeout(r, 300));
    setSubmitted(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MarketingHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <Badge variant="primary" className="mb-2">Enterprise & Multi-Site Sales</Badge>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Contact our solutions team
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Need custom seat limits, dedicated SSO, or multi-region tenant governance? Send us your requirements.
        </p>

        <Card className="mt-8">
          <CardContent className="p-6">
            {submitted ? (
              <div className="flex flex-col items-center py-8 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-success-soft text-success">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold text-foreground">Request received</h2>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  In a production deployment, your inquiry is routed to our enterprise onboarding specialists.
                </p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => setSubmitted(false)}>
                  Send another message
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="fullName">Full name</Label>
                    <Input id="fullName" {...register("fullName")} placeholder="Alex Morgan" />
                    {errors.fullName && <p className="text-xs text-danger">{errors.fullName.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="workEmail">Work email</Label>
                    <Input id="workEmail" type="email" {...register("workEmail")} placeholder="alex@example.com" />
                    {errors.workEmail && <p className="text-xs text-danger">{errors.workEmail.message}</p>}
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="organization">Organization</Label>
                    <Input id="organization" {...register("organization")} placeholder="Northstar Learning Group" />
                    {errors.organization && <p className="text-xs text-danger">{errors.organization.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="teamSize">Estimated team size</Label>
                    <SelectNative id="teamSize" {...register("teamSize")}>
                      <option value="1-50">1 – 50 seats</option>
                      <option value="50-200">50 – 200 seats</option>
                      <option value="200+">200+ seats</option>
                    </SelectNative>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="message">Modules & deployment notes</Label>
                  <Textarea id="message" {...register("message")} placeholder="Tell us which modules and compliance requirements matter most..." />
                  {errors.message && <p className="text-xs text-danger">{errors.message.message}</p>}
                </div>
                <Button type="submit" loading={isSubmitting}>Submit Inquiry</Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
      <MarketingFooter />
    </div>
  );
}
