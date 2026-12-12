"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { MarketingFooter, MarketingHeader } from "@/components/shell/marketing-chrome";
import { DEMO_PLATFORM_PLANS } from "@/mocks/fixtures/core";
import { MODULE_CATALOG } from "@/lib/entitlements";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/overlays";
import type { ModuleKey } from "@/types/core";

export default function PricingPage() {
  const [interval, setInterval] = React.useState<"monthly" | "annual">("monthly");
  const [selectedModules, setSelectedModules] = React.useState<ModuleKey[]>(["hr", "crm", "staff_tasks"]);

  const toggleModule = (key: ModuleKey) => {
    setSelectedModules((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const rawTotal = selectedModules.reduce(
    (sum, k) => sum + (MODULE_CATALOG.find((m) => m.key === k)?.monthlyPriceUsd ?? 0),
    0
  );
  const estimatedMonthly = interval === "annual" ? Math.round(rawTotal * 0.85) : rawTotal;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MarketingHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8 space-y-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Badge variant="accent" className="mb-2">Transparent Modular Pricing</Badge>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Plans & per-module entitlements
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Start with a core plan and add or remove modules as your organization grows. Authoritative proration and taxes are always calculated server-side.
            </p>
          </div>
          <div className="inline-flex items-center rounded-[var(--radius-md)] border border-border bg-surface p-1">
            <Button
              size="sm"
              variant={interval === "monthly" ? "primary" : "ghost"}
              onClick={() => setInterval("monthly")}
            >
              Monthly
            </Button>
            <Button
              size="sm"
              variant={interval === "annual" ? "primary" : "ghost"}
              onClick={() => setInterval("annual")}
            >
              Annual (Save 15%)
            </Button>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {DEMO_PLATFORM_PLANS.map((plan) => {
            const price = interval === "annual" ? plan.annualBasePrice : plan.monthlyBasePrice;
            return (
              <Card key={plan.id} className={plan.id === "plan_professional" ? "border-primary shadow-[var(--shadow-sm)]" : ""}>
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-foreground">{plan.name}</h2>
                    {plan.id === "plan_professional" && <Badge variant="primary">Most Popular</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">{plan.description}</p>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-semibold text-foreground tabular-nums">${price}</span>
                    <span className="text-xs text-muted-foreground">/ month base</span>
                  </div>
                  <ul className="space-y-2 border-t border-border pt-4 text-xs">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      <span>Up to {plan.seatLimit} workspace seats</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      <span>{plan.storageLimitGb} GB encrypted storage</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      <span>Includes {plan.includedModules.length} starter modules</span>
                    </li>
                  </ul>
                  <Button asChild className="w-full" variant={plan.id === "plan_professional" ? "primary" : "outline"}>
                    <Link href="/onboarding">Start 14-day trial</Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Modular Estimator */}
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex-1 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-foreground">Interactive Module Bundle Estimator</h2>
                  <p className="text-xs text-muted-foreground">
                    Estimate your monthly modular rate before starting workspace onboarding.
                  </p>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {MODULE_CATALOG.map((mod) => {
                    const checked = selectedModules.includes(mod.key);
                    return (
                      <label
                        key={mod.key}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-border bg-surface-subtle px-3 py-2.5 text-xs hover:border-border-strong"
                      >
                        <div className="flex items-center gap-2">
                          <Checkbox checked={checked} onCheckedChange={() => toggleModule(mod.key)} />
                          <span className="font-medium text-foreground">{mod.shortName}</span>
                        </div>
                        <span className="text-muted-foreground tabular-nums">${mod.monthlyPriceUsd}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="w-full rounded-[var(--radius-md)] border border-border bg-surface-subtle p-5 lg:w-72">
                <p className="text-xs font-medium text-muted-foreground">Estimated {interval} rate</p>
                <p className="mt-1 text-3xl font-semibold text-foreground tabular-nums">
                  ${estimatedMonthly}
                  <span className="text-xs font-normal text-muted-foreground"> / mo</span>
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {selectedModules.length} module{selectedModules.length === 1 ? "" : "s"} selected. Exact invoice & tax finalized at checkout.
                </p>
                <Button asChild className="mt-4 w-full">
                  <Link href="/onboarding">Create Workspace</Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
      <MarketingFooter />
    </div>
  );
}
