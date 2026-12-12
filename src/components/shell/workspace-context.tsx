"use client";

import * as React from "react";
import type { CurrentWorkspaceContext, SessionUser } from "@/types/core";

interface WorkspaceContextValue extends CurrentWorkspaceContext {
  user: SessionUser;
  refetchContext: () => void;
}

const WorkspaceContext = React.createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  value,
  children,
}: {
  value: WorkspaceContextValue;
  children: React.ReactNode;
}) {
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = React.useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside a TenantWorkspaceProvider.");
  }
  return ctx;
}
