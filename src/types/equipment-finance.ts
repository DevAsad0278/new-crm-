// Equipment
export interface AssetRecord {
  id: string;
  organizationId: string;
  assetTag: string;
  name: string;
  category: "Laptop" | "Monitor" | "Audio/Video" | "Mobile Device" | "Network";
  serialNumber: string;
  location: string;
  purchaseDate: string;
  purchaseValue: number;
  currency: string;
  warrantyEndDate: string;
  status: "available" | "assigned" | "maintenance" | "retired";
  assigneeName?: string;
  handoverConfirmed?: boolean;
  returnDueAt?: string;
}

export interface MaintenanceRecord {
  id: string;
  organizationId: string;
  assetId: string;
  assetTag: string;
  assetName: string;
  issue: string;
  vendor: string;
  scheduledDate: string;
  cost: number;
  currency: string;
  status: "scheduled" | "in_progress" | "completed";
}

// Finance
export interface FinanceAccountRecord {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  type: "Asset" | "Liability" | "Equity" | "Revenue" | "Expense";
  balance: number;
  currency: string;
  lastReconciledAt: string;
}

export interface FinanceInvoiceRecord {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  counterpartyName: string;
  counterpartyEmail: string;
  issuedAt: string;
  dueAt: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  currency: string;
  status: "draft" | "issued" | "partially_paid" | "paid" | "overdue" | "void";
  lineItems: { description: string; quantity: number; unitPrice: number; total: number }[];
  payments: { id: string; paidAt: string; method: string; amount: number }[];
}

export interface FinanceExpenseRecord {
  id: string;
  organizationId: string;
  title: string;
  submittedBy: string;
  category: string;
  costCenter: string;
  amount: number;
  currency: string;
  incurredAt: string;
  receiptFileName?: string;
  status: "draft" | "pending_approval" | "approved" | "reimbursed" | "rejected";
}

export interface FinanceVendorRecord {
  id: string;
  organizationId: string;
  name: string;
  category: string;
  contactEmail: string;
  paymentTerms: string;
  totalSpendYtd: number;
  currency: string;
  status: "active" | "on_hold";
}

export interface FinanceBudgetRecord {
  id: string;
  organizationId: string;
  department: string;
  category: string;
  period: string;
  allocatedAmount: number;
  actualAmount: number;
  approvalThreshold: number;
  currency: string;
}

export interface FinanceTransactionRecord {
  id: string;
  organizationId: string;
  reference: string;
  date: string;
  description: string;
  accountName: string;
  type: "credit" | "debit";
  amount: number;
  currency: string;
  status: "posted" | "pending" | "reversed";
}
