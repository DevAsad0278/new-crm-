"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { MarketingFooter, MarketingHeader } from "@/components/shell/marketing-chrome";
import { MODULE_CATALOG } from "@/lib/entitlements";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const ROLE_PREVIEWS = [
  {
    key: "owner",
    label: "Organization Owner",
    org: "Northstar Learning Group",
    modules: ["LMS", "HR", "Payroll"],
    widgets: ["Seat & Student Capacity (28/50 seats · 312/500 students)", "Payroll Trial Notice (Ends Dec 26)", "Pending Invitations & Audit Trail"],
  },
  {
    key: "trainer",
    label: "LMS Trainer",
    org: "Northstar Learning Group",
    modules: ["LMS (Trainer Workspace)"],
    widgets: ["My Assigned Courses (2 published)", "Active Cohorts (82 enrolled learners)", "Pending Assignment Grading Queue"],
  },
  {
    key: "student",
    label: "LMS Student",
    org: "Northstar Learning Group",
    modules: ["LMS (Learner Portal)"],
    widgets: ["Continue Learning: Workplace Communication (45%)", "Mastery Quiz Due Dec 18", "Earned & Pending Certificates"],
  },
  {
    key: "ops",
    label: "Front Desk & Team Manager",
    org: "Meridian Trade Partners",
    modules: ["Reception", "Staff Tasks", "CRM", "Finance"],
    widgets: ["Visitors On-Site (1 checked in · Badge V-204)", "Staff Tasks In Review (1 awaiting approval)", "Today's Appointments (Europe/London)"],
  },
];

export default function LandingPage() {
  const [selectedRole, setSelectedRole] = React.useState(ROLE_PREVIEWS[0]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MarketingHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-border bg-surface">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-20">
            <div className="lg:col-span-6 space-y-5">
              <Badge variant="primary" className="gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                Multi-Tenant · Module-Entitled · RBAC-Enforced
              </Badge>
              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                One isolated operating system. Subscribe only to the modules your organization runs.
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Unite HR, Payroll, CRM, LMS, Recruitment, Equipment, Reception, Staff Tasks, and Finance under strict organization isolation and granular role-based access control.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg">
                  <Link href="/auth/sign-in">
                    Explore Demo Workspaces
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/modules">Browse 9 Modules</Link>
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-4 border-t border-border pt-5 text-xs">
                <div>
                  <p className="font-semibold text-foreground tabular-nums">9 Modules</p>
                  <p className="text-muted-foreground">Independently entitled</p>
                </div>
                <div>
                  <p className="font-semibold text-foreground tabular-nums">3 Demo Tenants</p>
                  <p className="text-muted-foreground">Multi-org switching</p>
                </div>
                <div>
                  <p className="font-semibold text-foreground tabular-nums">11 Personas</p>
                  <p className="text-muted-foreground">Role-aware dashboards</p>
                </div>
              </div>
            </div>

            {/* Interactive Role-Aware Workspace Preview */}
            <div className="lg:col-span-6">
              <Card className="border-border-strong shadow-[var(--shadow-md)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-primary" />
                    <span className="text-xs font-semibold text-foreground">Live Role-Adaptive Preview</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {ROLE_PREVIEWS.map((rp) => (
                      <button
                        key={rp.key}
                        type="button"
                        onClick={() => setSelectedRole(rp)}
                        className={`rounded-[var(--radius-sm)] px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          selectedRole.key === rp.key
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                        }`}
                      >
                        {rp.label}
                      </button>
                    ))}
                  </div>
                </div>
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">Tenant Context</p>
                      <p className="text-sm font-semibold text-foreground">{selectedRole.org}</p>
                    </div>
                    <Badge variant="accent">{selectedRole.label}</Badge>
                  </div>
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Visible Navigation Modules
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedRole.modules.map((m) => (
                        <Badge key={m} variant="primary">{m}</Badge>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Permitted Dashboard Widgets
                    </p>
                    {selectedRole.widgets.map((w) => (
                      <div
                        key={w}
                        className="flex items-center gap-2.5 rounded-[var(--radius-sm)] border border-border bg-surface-subtle px-3 py-2 text-xs text-foreground"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Architecture Pillars */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-8 max-w-2xl">
            <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Built for strict enterprise tenancy and zero-trust UI boundaries
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Every route, navigation item, sensitive field, and action respects organization entitlements and server-verified permissions.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                icon: Layers,
                title: "Explicit Tenant Context",
                body: "Switching organizations clears tenant-scoped query caches immediately and reloads entitlements, locale, timezone, and currency.",
              },
              {
                icon: KeyRound,
                title: "Module Entitlements + RBAC",
                body: "Subscription entitles the workspace; roles and scoped permissions entitle the user. Unsubscribed URLs render clear upgrade or denial states.",
              },
              {
                icon: Lock,
                title: "Privacy & Audit Controls",
                body: "PII fields mask automatically when unpermitted, destructive actions require reason-backed confirmation, and all sensitive changes audit-log.",
              },
            ].map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Card key={pillar.title}>
                  <CardContent className="p-5 space-y-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-primary-soft text-primary">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="text-sm font-semibold text-foreground">{pillar.title}</h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">{pillar.body}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* 9 Modules Showcase */}
        <section className="border-t border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                  Nine independently subscribable modules
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Activate HR, Payroll, CRM, LMS, Recruitment, Equipment, Reception, Staff Tasks, or Finance in any combination.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/pricing">Compare Plans & Module Pricing</Link>
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {MODULE_CATALOG.map((mod) => (
                <Card key={mod.key} className="flex flex-col justify-between">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="neutral">{mod.category}</Badge>
                      <span className="text-xs font-semibold text-foreground tabular-nums">
                        ${mod.monthlyPriceUsd}/mo
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">{mod.name}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{mod.description}</p>
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {mod.personas.map((p) => (
                        <span
                          key={p}
                          className="rounded bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <Card className="border-primary/20 bg-primary text-primary-foreground">
            <CardContent className="flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-border">
                  <Sparkles className="h-3.5 w-3.5" />
                  Ready in under 60 seconds
                </div>
                <h2 className="text-xl font-semibold tracking-tight">
                  Launch a new organization workspace or test any persona live
                </h2>
                <p className="text-xs text-primary-foreground/80">
                  All demo records use fictional seed data and can be inspected across Education, Software, and Services tenants.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <Button asChild variant="secondary">
                  <Link href="/auth/sign-in">Open Demo Sign-In</Link>
                </Button>
                <Button asChild variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10">
                  <Link href="/onboarding">Start Onboarding</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
