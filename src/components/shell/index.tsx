"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Award,
  Bell,
  Briefcase,
  Building2,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Command,
  CreditCard,
  FileText,
  FlaskConical,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  KeyRound,
  Landmark,
  Laptop,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { setDemoSimulationState, type DemoDataStateSimulation } from "@/lib/api/client";
import { clearTenantCaches, queryKeys } from "@/lib/query/keys";
import { getAccessibleModules, getModuleDefinition } from "@/lib/entitlements";
import { hasPermission } from "@/lib/permissions";
import { useUiStore } from "@/lib/store/ui-store";
import { cn, isDemoMode, tenantPath } from "@/lib/utils";
import { useWorkspace } from "@/components/shell/workspace-context";
import { AvatarInitials, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/overlays";
import type { ModuleKey, NotificationItem, SessionUser } from "@/types/core";

const MODULE_ICONS: Record<ModuleKey, React.ComponentType<{ className?: string }>> = {
  hr: Users,
  payroll: Wallet,
  crm: FolderKanban,
  lms: GraduationCap,
  recruitment: Briefcase,
  equipment: Laptop,
  reception: UserCheck,
  staff_tasks: CheckSquare,
  finance: Landmark,
};

export function DemoEnvironmentBar() {
  const demo = isDemoMode();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { demoSimulation, setDemoSimulation, addToast } = useUiStore();

  const { data: demoData } = useQuery({
    queryKey: ["demo-accounts"],
    queryFn: () =>
      apiClient.get<{
        accounts: (SessionUser & { demoCategory: string })[];
      }>("/api/v1/auth/demo-accounts", undefined, { skipSimulation: true }),
    enabled: demo,
    staleTime: 60_000,
  });

  const switchUserMutation = useMutation({
    mutationFn: (account: SessionUser & { demoCategory: string }) =>
      apiClient.post<{ user: SessionUser }>("/api/v1/auth/sign-in", { demoUserId: account.id }),
    onSuccess: (res, account) => {
      clearTenantCaches(queryClient);
      queryClient.setQueryData(queryKeys.me, { user: res.user });
      addToast({
        title: `Switched demo persona to ${res.user.name}`,
        description: account.demoCategory,
        variant: "success",
      });
      if (res.user.isPlatformAdmin) {
        router.push("/platform");
      } else if (res.user.memberships[0]) {
        router.push(tenantPath(res.user.memberships[0].slug, "/workspace"));
      }
      router.refresh();
    },
  });

  if (!demo) return null;

  const handleSimChange = (mode: DemoDataStateSimulation) => {
    setDemoSimulation(mode);
    setDemoSimulationState(mode);
    queryClient.invalidateQueries();
    addToast({
      title: `Demo state: ${mode}`,
      description:
        mode === "normal"
          ? "Showing populated deterministic demo fixtures."
          : mode === "empty"
            ? "Simulating empty list states across data views."
            : "Simulating API error state with retry affordances.",
    });
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-full border border-accent-border bg-accent-soft px-2.5 py-1 text-[11px] font-semibold tracking-wide text-accent-foreground hover:opacity-90 cursor-pointer"
          title="Demo environment controls"
        >
          <FlaskConical className="h-3 w-3" aria-hidden="true" />
          <span>DEMO</span>
          {demoSimulation !== "normal" && (
            <span className="rounded bg-accent px-1 text-[10px] text-white uppercase">
              {demoSimulation}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-88 p-4">
        <div className="space-y-3">
          <div>
            <p className="text-xs font-semibold text-foreground">Demo Environment Controls</p>
            <p className="text-[11px] text-muted-foreground">
              Fictional seed data only. Switch personas to verify RBAC, entitlements, and role-aware dashboards.
            </p>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Data State Simulation
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(["normal", "empty", "error"] as const).map((mode) => (
                <Button
                  key={mode}
                  size="sm"
                  variant={demoSimulation === mode ? "primary" : "outline"}
                  onClick={() => handleSimChange(mode)}
                  className="capitalize text-xs"
                >
                  {mode}
                </Button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Quick Persona Switch
            </p>
            <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
              {demoData?.accounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => switchUserMutation.mutate(acc)}
                  className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-transparent px-2 py-1.5 text-left text-xs hover:border-border hover:bg-surface-subtle cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{acc.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{acc.demoCategory}</p>
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function OrganizationSwitcher() {
  const { organization, user } = useWorkspace();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();

  const handleSwitch = (slug: string, name: string, status: string) => {
    if (slug === organization.slug) return;
    if (status === "suspended") {
      addToast({
        title: "Organization suspended",
        description: `${name} is currently suspended. Contact platform support.`,
        variant: "danger",
      });
      return;
    }
    clearTenantCaches(queryClient);
    router.push(tenantPath(slug, "/workspace"));
    addToast({
      title: `Switched workspace to ${name}`,
      description: "Cleared previous tenant cache and refreshed entitlements.",
      variant: "success",
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex max-w-[230px] items-center gap-2 rounded-[var(--radius-sm)] border border-border bg-surface px-2.5 py-1.5 text-left text-xs font-medium text-foreground shadow-xs hover:bg-surface-subtle cursor-pointer"
          aria-label="Switch organization workspace"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] bg-primary text-[10px] font-bold text-primary-foreground">
            {organization.logoText || organization.name.slice(0, 2).toUpperCase()}
          </span>
          <span className="truncate">{organization.name}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Your Organizations</DropdownMenuLabel>
        {user.memberships.map((m) => (
          <DropdownMenuItem
            key={m.organizationId}
            onSelect={() => handleSwitch(m.slug, m.name, m.status)}
            className="flex items-center justify-between"
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-foreground">{m.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{m.roles.join(", ")}</p>
            </div>
            {m.slug === organization.slug && (
              <Badge variant="primary" className="text-[10px]">
                Active
              </Badge>
            )}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/onboarding" className="text-xs font-medium text-primary">
            + Create new organization
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NotificationCenter() {
  const { organization } = useWorkspace();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: queryKeys.org.notifications(organization.id),
    queryFn: () =>
      apiClient.get<{ items: NotificationItem[] }>(
        `/api/v1/organizations/${organization.id}/notifications`
      ),
  });

  const markAllMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/notifications/read-all`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.notifications(organization.id) });
    },
  });

  const items = data?.items ?? [];
  const unread = items.filter((i) => !i.read).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-danger" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <span className="text-xs font-semibold text-foreground">
            Notifications {unread > 0 ? `(${unread})` : ""}
          </span>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => markAllMutation.mutate()}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
            >
              <CheckCheck className="h-3 w-3" />
              Mark all read
            </button>
          )}
        </div>
        <div className="max-h-72 divide-y divide-border overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-muted-foreground">
              No notifications for {organization.name}.
            </p>
          ) : (
            items.slice(0, 5).map((n) => (
              <Link
                key={n.id}
                href={n.href ? tenantPath(organization.slug, n.href) : tenantPath(organization.slug, "/notifications")}
                className={cn(
                  "block px-4 py-2.5 transition-colors hover:bg-surface-subtle",
                  !n.read && "bg-primary-soft/30"
                )}
              >
                <p className="text-xs font-medium text-foreground">{n.title}</p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{n.message}</p>
              </Link>
            ))
          )}
        </div>
        <div className="border-t border-border px-4 py-2 text-center">
          <Link
            href={tenantPath(organization.slug, "/notifications")}
            className="text-xs font-medium text-primary hover:underline"
          >
            View notification center
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function CommandMenu() {
  const { commandMenuOpen, setCommandMenuOpen } = useUiStore();
  const { organization, entitlements, membership } = useWorkspace();
  const [query, setQuery] = React.useState("");
  const router = useRouter();

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandMenuOpen(!commandMenuOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandMenuOpen, setCommandMenuOpen]);

  const accessibleModules = getAccessibleModules(entitlements, membership);

  const entries = React.useMemo(() => {
    const list: { label: string; group: string; href: string }[] = [
      { label: "Workspace Overview", group: "Workspace", href: tenantPath(organization.slug, "/workspace") },
      { label: "People Directory", group: "Workspace", href: tenantPath(organization.slug, "/people") },
      { label: "Roles & Permissions", group: "Workspace", href: tenantPath(organization.slug, "/roles") },
      { label: "Subscription & Modules", group: "Workspace", href: tenantPath(organization.slug, "/subscription") },
      { label: "Organization Settings", group: "Workspace", href: tenantPath(organization.slug, "/settings") },
    ];
    for (const mod of accessibleModules) {
      for (const nav of mod.navItems) {
        if (!nav.requiredPermissions || nav.requiredPermissions.some((p) => hasPermission(membership, p))) {
          list.push({
            label: `${mod.shortName} · ${nav.label}`,
            group: mod.name,
            href: tenantPath(organization.slug, nav.path),
          });
        }
      }
    }
    if (!query.trim()) return list.slice(0, 12);
    const q = query.toLowerCase();
    return list.filter(
      (item) => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)
    );
  }, [accessibleModules, membership, organization.slug, query]);

  return (
    <Dialog open={commandMenuOpen} onOpenChange={setCommandMenuOpen}>
      <DialogContent className="max-w-lg p-0 overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Quick navigation</DialogTitle>
        </DialogHeader>
        <div className="flex items-center border-b border-border px-3.5 py-2.5">
          <Search className="mr-2 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${organization.name} pages & modules...`}
            className="border-0 shadow-none focus-visible:ring-0"
            autoFocus
          />
        </div>
        <div className="max-h-80 divide-y divide-border overflow-y-auto p-1.5">
          {entries.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">No matching destinations.</p>
          ) : (
            entries.map((entry) => (
              <button
                key={entry.href + entry.label}
                type="button"
                onClick={() => {
                  setCommandMenuOpen(false);
                  setQuery("");
                  router.push(entry.href);
                }}
                className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-3 py-2 text-left text-xs hover:bg-surface-muted cursor-pointer"
              >
                <span className="font-medium text-foreground">{entry.label}</span>
                <span className="text-[11px] text-muted-foreground">{entry.group}</span>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ModuleNavigation({ moduleKey }: { moduleKey: ModuleKey }) {
  const { organization, membership } = useWorkspace();
  const pathname = usePathname();
  const def = getModuleDefinition(moduleKey);

  const visibleItems = def.navItems.filter(
    (item) =>
      !item.requiredPermissions ||
      item.requiredPermissions.some((p) => hasPermission(membership, p))
  );

  return (
    <div className="mb-5 border-b border-border">
      <nav aria-label={`${def.name} sub-navigation`} className="-mb-px flex gap-1 overflow-x-auto">
        {visibleItems.map((item) => {
          const href = tenantPath(organization.slug, item.path);
          const isActive =
            item.path === def.basePath
              ? pathname === href || pathname === `${href}/overview`
              : pathname.startsWith(href);
          return (
            <Link
              key={item.path}
              href={href}
              className={cn(
                "whitespace-nowrap border-b-2 px-3 py-2 text-xs font-medium transition-colors",
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:border-border-strong hover:text-foreground"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function TenantShell({ children }: { children: React.ReactNode }) {
  const { organization, user, membership, entitlements } = useWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { sidebarCollapsed, toggleSidebar, mobileNavOpen, setMobileNavOpen, setCommandMenuOpen, addToast } =
    useUiStore();

  const accessibleModules = getAccessibleModules(entitlements, membership);

  const signOutMutation = useMutation({
    mutationFn: () => apiClient.post("/api/v1/auth/sign-out"),
    onSuccess: () => {
      clearTenantCaches(queryClient);
      queryClient.clear();
      addToast({ title: "Signed out", description: "Tenant session and caches cleared." });
      router.push("/auth/sign-in");
    },
  });

  const coreNav = [
    { label: "Workspace", href: tenantPath(organization.slug, "/workspace"), icon: LayoutDashboard, show: true },
    {
      label: "Modules",
      href: tenantPath(organization.slug, "/modules"),
      icon: Package,
      show: true,
    },
    {
      label: "People",
      href: tenantPath(organization.slug, "/people"),
      icon: Users,
      show: hasPermission(membership, "workspace.people.read"),
    },
    {
      label: "Roles & Access",
      href: tenantPath(organization.slug, "/roles"),
      icon: KeyRound,
      show: hasPermission(membership, "workspace.roles.manage"),
    },
    {
      label: "Invitations",
      href: tenantPath(organization.slug, "/invitations"),
      icon: Sparkles,
      show: hasPermission(membership, "workspace.people.manage"),
    },
    {
      label: "Subscription",
      href: tenantPath(organization.slug, "/subscription"),
      icon: CreditCard,
      show: hasPermission(membership, "workspace.subscription.manage"),
    },
    {
      label: "Billing",
      href: tenantPath(organization.slug, "/billing"),
      icon: Receipt,
      show: hasPermission(membership, "workspace.subscription.manage"),
    },
    {
      label: "Settings",
      href: tenantPath(organization.slug, "/settings"),
      icon: Settings,
      show: hasPermission(membership, "workspace.settings.manage"),
    },
  ].filter((item) => item.show);

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex h-14 items-center justify-between border-b border-border px-3.5">
        <Link
          href={tenantPath(organization.slug, "/workspace")}
          className="flex items-center gap-2 min-w-0"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-primary text-xs font-bold text-primary-foreground">
            {organization.logoText || "VW"}
          </span>
          {(!sidebarCollapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">{organization.name}</p>
              <p className="truncate text-[10px] text-muted-foreground">{organization.industry} · {organization.currency}</p>
            </div>
          )}
        </Link>
        {isMobile ? (
          <Button variant="ghost" size="icon" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation">
            <X className="h-4 w-4" />
          </Button>
        ) : (
          <Button variant="ghost" size="icon" onClick={toggleSidebar} aria-label="Toggle sidebar">
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        )}
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        <div>
          {(!sidebarCollapsed || isMobile) && (
            <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Organization
            </p>
          )}
          <nav className="space-y-0.5" aria-label="Organization navigation">
            {coreNav.map((item) => {
              const Icon = item.icon;
              const active =
                item.href.endsWith("/workspace")
                  ? pathname === item.href || pathname === tenantPath(organization.slug, "/")
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => isMobile && setMobileNavOpen(false)}
                  title={sidebarCollapsed && !isMobile ? item.label : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-primary-soft text-primary"
                      : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {(!sidebarCollapsed || isMobile) && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        <div>
          {(!sidebarCollapsed || isMobile) && (
            <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Subscribed Modules ({accessibleModules.length})
            </p>
          )}
          <nav className="space-y-0.5" aria-label="Subscribed modules">
            {accessibleModules.map((mod) => {
              const Icon = MODULE_ICONS[mod.key];
              const href = tenantPath(organization.slug, mod.basePath);
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={mod.key}
                  href={href}
                  onClick={() => isMobile && setMobileNavOpen(false)}
                  title={sidebarCollapsed && !isMobile ? mod.name : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-primary-soft text-primary"
                      : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {(!sidebarCollapsed || isMobile) && <span className="truncate">{mod.shortName}</span>}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="border-t border-border p-3">
        {(!sidebarCollapsed || isMobile) ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-foreground">{user.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{membership.roles[0]}</p>
            </div>
            {user.isPlatformAdmin && (
              <Link
                href="/platform"
                className="rounded border border-border px-2 py-0.5 text-[10px] font-semibold text-foreground hover:bg-surface-muted"
              >
                Platform
              </Link>
            )}
          </div>
        ) : (
          <div className="flex justify-center">
            <AvatarInitials initials={user.avatarInitials} className="h-7 w-7 text-[10px]" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border transition-all duration-200 lg:block",
          sidebarCollapsed ? "w-16" : "w-60"
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Workspace navigation">
          <div className="fixed inset-0 bg-foreground/30" onClick={() => setMobileNavOpen(false)} />
          <div className="relative z-10 h-full w-72 border-r border-border shadow-[var(--shadow-lg)]">
            {sidebarContent(true)}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <OrganizationSwitcher />
            <Badge variant="neutral" className="hidden sm:inline-flex text-[11px]">
              {membership.roles[0]}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="hidden md:inline-flex gap-2 text-xs text-muted-foreground"
              onClick={() => setCommandMenuOpen(true)}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick search...</span>
              <kbd className="inline-flex items-center gap-0.5 rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[10px]">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </Button>

            <DemoEnvironmentBar />
            <NotificationCenter />

            <Button asChild variant="ghost" size="icon" aria-label="Help and module catalogue">
              <Link href="/modules">
                <HelpCircle className="h-4 w-4" />
              </Link>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-full p-0.5 hover:bg-surface-muted cursor-pointer"
                  aria-label="User menu"
                >
                  <AvatarInitials initials={user.avatarInitials} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="text-xs font-semibold text-foreground">{user.name}</p>
                  <p className="text-[11px] font-normal text-muted-foreground">{user.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href={tenantPath(organization.slug, "/profile")}>My Profile & Sessions</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={tenantPath(organization.slug, "/notifications")}>Notifications</Link>
                </DropdownMenuItem>
                {user.isPlatformAdmin && (
                  <DropdownMenuItem asChild>
                    <Link href="/platform">Platform Super Admin Console</Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => signOutMutation.mutate()}
                  className="text-danger focus:text-danger"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <CommandMenu />
    </div>
  );
}

export function PlatformShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const nav = [
    { label: "Platform Overview", href: "/platform", icon: LayoutDashboard },
    { label: "Organizations", href: "/platform/organizations", icon: Building2 },
    { label: "Subscriptions", href: "/platform/subscriptions", icon: CreditCard },
    { label: "Plans & Limits", href: "/platform/plans", icon: Award },
    { label: "Global Modules", href: "/platform/modules", icon: Package },
    { label: "Platform Users", href: "/platform/users", icon: Users },
    { label: "Platform Audit Logs", href: "/platform/audit-logs", icon: Activity },
    { label: "Platform Settings", href: "/platform/settings", icon: Settings },
  ];

  const signOutMutation = useMutation({
    mutationFn: () => apiClient.post("/api/v1/auth/sign-out"),
    onSuccess: () => {
      queryClient.clear();
      addToast({ title: "Signed out of Platform Console" });
      router.push("/auth/sign-in");
    },
  });

  const sidebar = (
    <div className="flex h-full flex-col bg-platform-sidebar text-platform-sidebar-foreground">
      <div className="flex h-14 items-center justify-between border-b border-platform-sidebar-border px-4">
        <Link href="/platform" className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-platform-accent text-xs font-bold text-platform-sidebar">
            SA
          </span>
          <div>
            <p className="text-xs font-semibold tracking-tight text-white">Platform Console</p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-platform-accent">
              SaaS Super Admin
            </p>
          </div>
        </Link>
        {mobileOpen && (
          <button type="button" onClick={() => setMobileOpen(false)} className="lg:hidden text-platform-sidebar-muted">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <nav className="flex-1 space-y-1 p-3" aria-label="Platform console navigation">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/platform" ? pathname === "/platform" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-xs font-medium transition-colors",
                active
                  ? "bg-platform-sidebar-hover text-platform-accent border border-platform-sidebar-border"
                  : "text-platform-sidebar-muted hover:bg-platform-sidebar-hover hover:text-white"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-platform-sidebar-border p-3 text-xs">
        <p className="font-medium text-white">{user.name}</p>
        <p className="text-[11px] text-platform-sidebar-muted">{user.email}</p>
        <button
          type="button"
          onClick={() => signOutMutation.mutate()}
          className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-platform-accent hover:underline cursor-pointer"
        >
          <LogOut className="h-3 w-3" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 shrink-0 border-r border-platform-sidebar-border lg:block">
        <div className="sticky top-0 h-screen">{sidebar}</div>
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-foreground/40" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 h-full w-64">{sidebar}</div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}>
              <Menu className="h-4 w-4" />
            </Button>
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-border-strong bg-foreground px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-platform-accent" />
              Platform Super Admin Context
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <DemoEnvironmentBar />
            <Button asChild variant="outline" size="sm">
              <Link href="/app/northstar-learning/workspace">View Sample Tenant</Link>
            </Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
