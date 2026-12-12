import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-primary text-xs font-bold text-primary-foreground">
              VW
            </span>
            <span className="text-sm font-semibold tracking-tight text-foreground">
              Veridian Workspace
            </span>
            {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
              <Badge variant="accent" className="hidden sm:inline-flex text-[10px]">
                DEMO BUILD
              </Badge>
            )}
          </Link>
          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary marketing navigation">
            <Link href="/modules" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Modules
            </Link>
            <Link href="/pricing" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Pricing
            </Link>
            <Link href="/contact" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Contact Sales
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-2.5">
          <Button asChild variant="ghost" size="sm">
            <Link href="/auth/sign-in">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/onboarding">Create Workspace</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-semibold text-foreground">Veridian Workspace</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Multi-tenant modular operating system for modern organizations and training institutions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-xs text-muted-foreground">
          <Link href="/modules" className="hover:text-foreground">Modules</Link>
          <Link href="/pricing" className="hover:text-foreground">Pricing</Link>
          <Link href="/contact" className="hover:text-foreground">Contact</Link>
          <Link href="/auth/sign-in" className="hover:text-foreground">Sign in</Link>
          <Link href="/platform" className="hover:text-foreground">Platform Console</Link>
        </div>
      </div>
    </footer>
  );
}
