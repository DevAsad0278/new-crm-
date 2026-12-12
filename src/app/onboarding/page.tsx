"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, Sparkles } from "lucide-react";
import { apiClient, ApiClientError } from "@/lib/api/client";
import { MODULE_CATALOG } from "@/lib/entitlements";
import { queryKeys } from "@/lib/query/keys";
import { tenantPath } from "@/lib/utils";
import { useUiStore } from "@/lib/store/ui-store";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectNative } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/overlays";
import type { ModuleKey, OrganizationSummary } from "@/types/core";

export default function OnboardingPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [step, setStep] = React.useState(1);

  const [name, setName] = React.useState("");
  const [legalName, setLegalName] = React.useState("");
  const [industry, setIndustry] = React.useState("Software");
  const [orgType, setOrgType] = React.useState<"business" | "education" | "other">("business");
  const [country, setCountry] = React.useState("United States");
  const [timezone, setTimezone] = React.useState("America/New_York");
  const [currency, setCurrency] = React.useState("USD");
  const [planId, setPlanId] = React.useState("plan_professional");
  const [modules, setModules] = React.useState<ModuleKey[]>(["hr", "crm", "staff_tasks"]);
  const [invitesText, setInvitesText] = React.useState("teammate@example.com");

  const toggleModule = (key: ModuleKey) => {
    setModules((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{ organization: OrganizationSummary }>("/api/v1/onboarding", {
        name,
        legalName,
        industry,
        orgType,
        country,
        timezone,
        currency,
        planId,
        modules,
        invites: invitesText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.me });
      addToast({
        title: `Workspace "${res.organization.name}" created`,
        description: "14-day trial activated with your selected modules.",
        variant: "success",
      });
      router.push(tenantPath(res.organization.slug, "/workspace"));
    },
    onError: (err) => {
      addToast({
        title: "Failed to create workspace",
        description: err instanceof ApiClientError ? err.message : "Please check your inputs or sign in first.",
        variant: "danger",
      });
    },
  });

  const estimatedTotal = modules.reduce(
    (sum, m) => sum + (MODULE_CATALOG.find((item) => item.key === m)?.monthlyPriceUsd ?? 0),
    0
  );

  return (
    <div className="min-h-screen bg-background px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-primary text-xs font-bold text-primary-foreground">
              VW
            </span>
            <span className="text-sm font-semibold text-foreground">Organization Onboarding</span>
          </Link>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">Step {step} of 4</span>
        </div>

        {/* Progress Bar */}
        <div className="grid grid-cols-4 gap-2">
          {["Organization", "Modules & Plan", "Review Trial", "Invite Team"].map((label, idx) => (
            <div key={label} className="space-y-1">
              <div className={`h-1.5 rounded-full ${idx + 1 <= step ? "bg-primary" : "bg-border"}`} />
              <p className={`text-[11px] font-medium ${idx + 1 === step ? "text-foreground" : "text-muted-foreground"}`}>
                {label}
              </p>
            </div>
          ))}
        </div>

        <Card>
          <CardContent className="p-6 sm:p-8">
            {step === 1 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  <h1 className="text-lg font-semibold text-foreground">Create your organization workspace</h1>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="orgName">Organization name *</Label>
                    <Input id="orgName" value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Operations Group" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="legalName">Legal business name (optional)</Label>
                    <Input id="legalName" value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="Acme Operations Group LLC" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="orgType">Organization type</Label>
                    <SelectNative id="orgType" value={orgType} onChange={(e) => setOrgType(e.target.value as "business" | "education" | "other")}>
                      <option value="business">Business / Enterprise</option>
                      <option value="education">Education / Training</option>
                      <option value="other">Other</option>
                    </SelectNative>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="industry">Industry</Label>
                    <Input id="industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="country">Country</Label>
                    <SelectNative id="country" value={country} onChange={(e) => setCountry(e.target.value)}>
                      <option value="United States">United States</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="Canada">Canada</option>
                      <option value="Germany">Germany</option>
                    </SelectNative>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="timezone">Timezone</Label>
                      <SelectNative id="timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                        <option value="America/New_York">America/New_York</option>
                        <option value="America/Los_Angeles">America/Los_Angeles</option>
                        <option value="Europe/London">Europe/London</option>
                      </SelectNative>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="currency">Currency</Label>
                      <SelectNative id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                        <option value="USD">USD</option>
                        <option value="GBP">GBP</option>
                        <option value="EUR">EUR</option>
                        <option value="CAD">CAD</option>
                      </SelectNative>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Choose modules & plan</h2>
                  <p className="text-xs text-muted-foreground">
                    Selected modules become immediately available in your workspace navigation.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { id: "plan_starter", label: "Starter", limit: "25 seats · 50 GB" },
                    { id: "plan_professional", label: "Professional", limit: "60 seats · 150 GB" },
                    { id: "plan_enterprise", label: "Enterprise", limit: "250 seats · 500 GB" },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPlanId(p.id)}
                      className={`rounded-[var(--radius-md)] border p-3 text-left transition-colors cursor-pointer ${
                        planId === p.id ? "border-primary bg-primary-soft/30" : "border-border hover:border-border-strong"
                      }`}
                    >
                      <p className="text-xs font-semibold text-foreground">{p.label}</p>
                      <p className="text-[11px] text-muted-foreground">{p.limit}</p>
                    </button>
                  ))}
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {MODULE_CATALOG.map((mod) => {
                    const checked = modules.includes(mod.key);
                    return (
                      <label
                        key={mod.key}
                        className="flex cursor-pointer items-start justify-between gap-3 rounded-[var(--radius-md)] border border-border p-3 hover:border-border-strong"
                      >
                        <div className="flex items-start gap-2.5">
                          <Checkbox checked={checked} onCheckedChange={() => toggleModule(mod.key)} className="mt-0.5" />
                          <div>
                            <p className="text-xs font-semibold text-foreground">{mod.name}</p>
                            <p className="text-[11px] text-muted-foreground">{mod.category}</p>
                          </div>
                        </div>
                        <span className="text-xs font-medium text-foreground tabular-nums">${mod.monthlyPriceUsd}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-accent" />
                  <h2 className="text-lg font-semibold text-foreground">Review 14-day trial summary</h2>
                </div>
                <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Organization</span>
                    <span className="font-semibold text-foreground">{name} ({country})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Localization</span>
                    <span className="font-medium text-foreground">{timezone} · {currency}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Entitled modules ({modules.length})</span>
                    <span className="font-medium text-foreground">{modules.join(", ")}</span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2">
                    <span className="text-muted-foreground">Estimated monthly after trial</span>
                    <span className="text-sm font-semibold text-foreground tabular-nums">${estimatedTotal}/mo</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-success">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>14-day full-feature trial begins immediately with zero upfront charge.</span>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-foreground">Invite initial teammates (optional)</h2>
                <p className="text-xs text-muted-foreground">
                  Enter comma-separated emails. You can assign fine-grained module roles anytime inside your workspace.
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="invites">Teammate emails</Label>
                  <Input id="invites" value={invitesText} onChange={(e) => setInvitesText(e.target.value)} />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="neutral">Default role: Organization Member</Badge>
                  <Badge variant="primary">Setup checklist ready</Badge>
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
              <Button
                variant="outline"
                onClick={() => (step > 1 ? setStep(step - 1) : router.push("/"))}
              >
                <ArrowLeft className="h-4 w-4" />
                {step === 1 ? "Cancel" : "Back"}
              </Button>
              {step < 4 ? (
                <Button
                  disabled={step === 1 && name.trim().length < 2}
                  onClick={() => setStep(step + 1)}
                >
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button loading={createMutation.isPending} onClick={() => createMutation.mutate()}>
                  Launch Workspace
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
