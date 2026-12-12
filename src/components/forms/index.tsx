"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Calendar, Download, FileUp, Filter, Search, ShieldAlert, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/overlays";
import { ConfirmDialog } from "@/components/feedback";
import { useUiStore } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";

export function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-8"
        aria-label={placeholder}
      />
    </div>
  );
}

export function FilterPopover({
  label = "Filters",
  activeCount = 0,
  children,
}: {
  label?: string;
  activeCount?: number;
  children: React.ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <Filter className="h-3.5 w-3.5" />
          <span>{label}</span>
          {activeCount > 0 && (
            <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 space-y-3">
        {children}
      </PopoverContent>
    </Popover>
  );
}

export function DateRangePicker({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (next: { from: string; to: string }) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Calendar className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
      <Input
        type="date"
        value={from}
        onChange={(e) => onChange({ from: e.target.value, to })}
        className="h-8 w-36 text-xs"
        aria-label="Start date"
      />
      <span className="text-xs text-muted-foreground">to</span>
      <Input
        type="date"
        value={to}
        onChange={(e) => onChange({ from, to: e.target.value })}
        className="h-8 w-36 text-xs"
        aria-label="End date"
      />
    </div>
  );
}

export function DrawerForm({
  open,
  onOpenChange,
  title,
  description,
  isDirty = false,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  isDirty?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const handleCloseAttempt = (nextOpen: boolean) => {
    if (!nextOpen && isDirty) {
      const confirmed = window.confirm("You have unsaved changes. Discard changes and close?");
      if (!confirmed) return;
    }
    onOpenChange(nextOpen);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleCloseAttempt}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-[1px]" />
        <DialogPrimitive.Content
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-border bg-surface shadow-[var(--shadow-lg)] focus:outline-none"
        >
          <div className="flex items-start justify-between border-b border-border px-6 py-4">
            <div>
              <DialogPrimitive.Title className="text-base font-semibold text-foreground">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleCloseAttempt(false)}
              className="rounded-[var(--radius-sm)] p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              aria-label="Close drawer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && (
            <div className="flex items-center justify-end gap-2 border-t border-border bg-surface-subtle px-6 py-3.5">
              {footer}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function FileUploader({
  label = "Upload file",
  accept = ".pdf,.png,.jpg,.jpeg,.docx",
  maxSizeMb = 5,
  value,
  onChange,
}: {
  label?: string;
  accept?: string;
  maxSizeMb?: number;
  value?: { name: string; sizeLabel: string } | null;
  onChange: (file: { name: string; sizeLabel: string } | null) => void;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const [progress, setProgress] = React.useState<number>(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleFile = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (file.size > maxSizeMb * 1024 * 1024) {
      setError(`File exceeds maximum size of ${maxSizeMb} MB.`);
      return;
    }
    setProgress(35);
    setTimeout(() => setProgress(100), 180);
    onChange({
      name: file.name,
      sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
    });
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {value ? (
        <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-foreground">{value.name}</p>
            <p className="text-[11px] text-muted-foreground">
              {value.sizeLabel} · {progress === 100 ? "Ready" : "Uploading..."}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
              Replace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setProgress(0);
                onChange(null);
              }}
              aria-label="Remove file"
            >
              <Trash2 className="h-3.5 w-3.5 text-danger" />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full cursor-pointer flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed border-border-strong bg-surface-subtle px-4 py-5 text-center transition-colors hover:border-primary hover:bg-primary-soft/20"
        >
          <FileUp className="mb-1.5 h-5 w-5 text-muted-foreground" aria-hidden="true" />
          <span className="text-xs font-medium text-foreground">Click to select file</span>
          <span className="mt-0.5 text-[11px] text-muted-foreground">
            Accepted: {accept} (Max {maxSizeMb} MB)
          </span>
        </button>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function ExportMenu<T extends Record<string, unknown>>({
  data,
  filename,
  privacyNotice,
  disabled = false,
}: {
  data: T[];
  filename: string;
  privacyNotice?: string;
  disabled?: boolean;
}) {
  const { addToast } = useUiStore();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [formatType, setFormatType] = React.useState<"csv" | "json">("csv");

  const triggerDownload = (kind: "csv" | "json") => {
    if (data.length === 0) {
      addToast({ title: "Nothing to export", description: "There are no rows in the current view.", variant: "warning" });
      return;
    }
    let content = "";
    let mime = "text/csv;charset=utf-8;";
    if (kind === "json") {
      content = JSON.stringify(data, null, 2);
      mime = "application/json;charset=utf-8;";
    } else {
      const headers = Object.keys(data[0]);
      const rows = data.map((row) =>
        headers.map((h) => JSON.stringify(row[h] ?? "")).join(",")
      );
      content = [headers.join(","), ...rows].join("\n");
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.${kind}`;
    a.click();
    URL.revokeObjectURL(url);
    addToast({
      title: `Exported ${data.length} records`,
      description: `${filename}.${kind} downloaded and audit logged.`,
      variant: "success",
    });
  };

  const requestExport = (kind: "csv" | "json") => {
    setFormatType(kind);
    if (privacyNotice) {
      setConfirmOpen(true);
    } else {
      triggerDownload(kind);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" disabled={disabled}>
            <Download className="h-3.5 w-3.5" />
            Export
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => requestExport("csv")}>Export as CSV</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => requestExport("json")}>Export as JSON</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm data export"
        description={
          privacyNotice ??
          "This export contains organization records subject to your tenant privacy and retention policy."
        }
        confirmLabel={`Download ${formatType.toUpperCase()}`}
        onConfirm={() => {
          setConfirmOpen(false);
          triggerDownload(formatType);
        }}
      />
    </>
  );
}

export function PrivacyNoticeBanner({ message }: { message: string }) {
  return (
    <div className="mb-4 flex items-center gap-2.5 rounded-[var(--radius-md)] border border-info-border bg-info-soft px-3.5 py-2 text-xs text-info">
      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
