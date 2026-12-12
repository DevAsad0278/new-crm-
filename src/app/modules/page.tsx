"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { MarketingFooter, MarketingHeader } from "@/components/shell/marketing-chrome";
import { MODULE_CATALOG } from "@/lib/entitlements";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const CATEGORIES = ["All", "People & Pay", "Revenue & Hiring", "Learning", "Operations & Finance"] as const;

export default function ModulesDirectoryPage() {
  const [category, setCategory] = React.useState<(typeof CATEGORIES)[number]>("All");
  const filtered =
    category === "All" ? MODULE_CATALOG : MODULE_CATALOG.filter((m) => m.category === category);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MarketingHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Badge variant="primary" className="mb-2">Module Catalogue</Badge>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Every module designed to stand alone or compose together
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Subscribe to any combination of modules. Permissions and entitlements ensure users only see what belongs to their workspace and role.
            </p>
          </div>
          <Button asChild>
            <Link href="/onboarding">Configure Workspace</Link>
          </Button>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <Button
              key={cat}
              variant={category === cat ? "primary" : "outline"}
              size="sm"
              onClick={() => setCategory(cat)}
            >
              {cat}
            </Button>
          ))}
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((mod) => (
            <Card key={mod.key} className="flex flex-col justify-between">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <Badge variant="neutral">{mod.category}</Badge>
                  <span className="text-sm font-semibold text-foreground tabular-nums">
                    ${mod.monthlyPriceUsd}/mo
                  </span>
                </div>
                <div>
                  <h2 className="text-base font-semibold text-foreground">{mod.name}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{mod.description}</p>
                </div>
                <ul className="space-y-1.5 border-t border-border pt-3">
                  {mod.includedFeatures.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs text-foreground">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-border pt-3">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Primary Personas
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {mod.personas.map((p) => (
                      <Badge key={p} variant="neutral" className="text-[10px]">
                        {p}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
