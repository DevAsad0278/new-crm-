import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ColumnDef } from "@tanstack/react-table";
import { WorkspaceProvider } from "@/components/shell/workspace-context";
import { ModuleAccessGuard, PermissionGuard } from "@/components/access";
import { DataTable, StatusBadge } from "@/components/data-display";
import { DEMO_ORGANIZATIONS, DEMO_SUBSCRIPTIONS, DEMO_USERS } from "@/mocks/fixtures/core";

function renderWithWorkspace(ui: React.ReactElement) {
  return render(
    <WorkspaceProvider
      value={{
        organization: DEMO_ORGANIZATIONS[0],
        subscription: DEMO_SUBSCRIPTIONS.org_northstar,
        entitlements: DEMO_SUBSCRIPTIONS.org_northstar.modules,
        membership: {
          organizationId: "org_northstar",
          userId: "user_sara",
          roles: ["LMS Admin"],
          permissions: ["lms.course.read"],
        },
        user: DEMO_USERS[2],
        isDemo: true,
        refetchContext: () => {},
      }}
    >
      {ui}
    </WorkspaceProvider>
  );
}

describe("Access guards and shared UI components", () => {
  it("renders ModuleNotSubscribed when navigating to an unentitled module", () => {
    renderWithWorkspace(
      <ModuleAccessGuard moduleKey="crm">
        <div>CRM Content</div>
      </ModuleAccessGuard>
    );
    expect(screen.queryByText("CRM Content")).not.toBeInTheDocument();
    expect(screen.getByText(/CRM & Pipeline is not active in this workspace/i)).toBeInTheDocument();
  });

  it("renders AccessDenied when user lacks required page permission", () => {
    renderWithWorkspace(
      <PermissionGuard permission="workspace.subscription.manage" mode="page">
        <div>Billing Content</div>
      </PermissionGuard>
    );
    expect(screen.queryByText("Billing Content")).not.toBeInTheDocument();
    expect(screen.getByText(/403 · Permission Required/i)).toBeInTheDocument();
  });

  it("renders StatusBadge with accessible text label (never color alone)", () => {
    render(<StatusBadge status="trialing" />);
    expect(screen.getByText("Trialing")).toBeInTheDocument();
  });

  it("renders DataTable empty state when dataset is empty", () => {
    const cols: ColumnDef<{ id: string; name: string }, unknown>[] = [
      { accessorKey: "name", header: "Name" },
    ];
    render(
      <DataTable
        data={[]}
        columns={cols}
        emptyTitle="No visitors logged"
        emptyDescription="Check in a visitor to populate the log."
      />
    );
    expect(screen.getByText("No visitors logged")).toBeInTheDocument();
  });
});
