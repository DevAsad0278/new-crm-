import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError, AuditService, TenantContext, dateOnly, num, parseDate, stripNull } from '../common';
import { hasAnyPermission } from '../common/permissions';
import {
  CreateExpenseDto,
  CreateInvoiceDto,
  CreateTransactionDto,
  CreateVendorDto,
  UpdateExpenseDto,
  UpdateInvoiceDto,
} from './finance.dto';

const INVOICE_TRANSITIONS: Record<string, string[]> = {
  draft: ['draft', 'issued', 'void'],
  issued: ['issued', 'partially_paid', 'paid', 'overdue', 'void'],
  overdue: ['overdue', 'partially_paid', 'paid', 'void'],
  partially_paid: ['partially_paid', 'paid', 'overdue', 'void'],
  paid: ['paid'],
  void: ['void'],
};

const EXPENSE_TRANSITIONS: Record<string, string[]> = {
  draft: ['pending_approval'],
  pending_approval: ['approved', 'rejected'],
  approved: ['reimbursed'],
  reimbursed: [],
  rejected: [],
};

@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private serializeAccount(a: any) {
    return stripNull({
      id: a.id,
      organizationId: a.organizationId,
      code: a.code,
      name: a.name,
      type: a.type,
      balance: num(a.balance),
      currency: a.currency,
      lastReconciledAt: dateOnly(a.lastReconciledAt),
    });
  }

  private serializeInvoice(inv: any) {
    return stripNull({
      id: inv.id,
      organizationId: inv.organizationId,
      invoiceNumber: inv.invoiceNumber,
      counterpartyName: inv.counterpartyName,
      counterpartyEmail: inv.counterpartyEmail,
      issuedAt: dateOnly(inv.issuedAt),
      dueAt: dateOnly(inv.dueAt),
      subtotal: num(inv.subtotal),
      taxAmount: num(inv.taxAmount),
      totalAmount: num(inv.totalAmount),
      amountPaid: num(inv.amountPaid),
      currency: inv.currency,
      status: inv.status,
      lineItems: (inv.lineItems ?? []).map((li: any) => ({
        description: li.description,
        quantity: num(li.quantity),
        unitPrice: num(li.unitPrice),
        total: num(li.total),
      })),
      payments: (inv.payments ?? []).map((p: any) => ({
        id: p.id,
        paidAt: dateOnly(p.paidAt),
        method: p.method,
        amount: num(p.amount),
      })),
    });
  }

  private serializeExpense(e: any) {
    return stripNull({
      id: e.id,
      organizationId: e.organizationId,
      title: e.title,
      submittedBy: e.submittedBy,
      category: e.category,
      costCenter: e.costCenter,
      amount: num(e.amount),
      currency: e.currency,
      incurredAt: dateOnly(e.incurredAt),
      receiptFileName: e.receiptFileName ?? undefined,
      status: e.status,
      rejectionReason: e.rejectionReason ?? undefined,
    });
  }

  private serializeVendor(v: any) {
    return stripNull({
      id: v.id,
      organizationId: v.organizationId,
      name: v.name,
      category: v.category,
      contactEmail: v.contactEmail,
      paymentTerms: v.paymentTerms,
      totalSpendYtd: num(v.totalSpendYtd),
      currency: v.currency,
      status: v.status,
    });
  }

  private serializeBudget(b: any) {
    const txDebit = (b.transactions ?? [])
      .filter((t: any) => t.status === 'posted' && t.type === 'debit')
      .reduce((s: number, t: any) => s + num(t.amount), 0);
    return stripNull({
      id: b.id,
      organizationId: b.organizationId,
      department: b.department,
      category: b.category,
      period: b.period,
      allocatedAmount: num(b.allocatedAmount),
      actualAmount: num(b.actualAmount) + txDebit,
      approvalThreshold: num(b.approvalThreshold),
      currency: b.currency,
    });
  }

  private serializeTransaction(t: any) {
    return stripNull({
      id: t.id,
      organizationId: t.organizationId,
      reference: t.reference,
      date: dateOnly(t.date),
      description: t.description,
      accountName: t.accountName,
      type: t.type,
      amount: num(t.amount),
      currency: t.currency,
      status: t.status,
    });
  }

  async getOverview(tenant: TenantContext) {
    const [accounts, invoices, expenses, budgets, transactions] = await Promise.all([
      this.prisma.financeAccount.findMany({ where: { organizationId: tenant.org.id }, orderBy: { code: 'asc' } }),
      this.prisma.financeInvoice.findMany({
        where: { organizationId: tenant.org.id },
        include: { lineItems: true, payments: true },
        orderBy: { issuedAt: 'desc' },
      }),
      this.prisma.financeExpense.findMany({ where: { organizationId: tenant.org.id }, orderBy: { incurredAt: 'desc' } }),
      this.prisma.financeBudget.findMany({
        where: { organizationId: tenant.org.id },
        include: { transactions: true },
        orderBy: { department: 'asc' },
      }),
      this.prisma.financeTransaction.findMany({ where: { organizationId: tenant.org.id }, orderBy: { date: 'desc' } }),
    ]);

    return {
      accounts: accounts.map((a) => this.serializeAccount(a)),
      invoices: invoices.map((i) => this.serializeInvoice(i)),
      expenses: expenses.map((e) => this.serializeExpense(e)),
      budgets: budgets.map((b) => this.serializeBudget(b)),
      transactions: transactions.map((t) => this.serializeTransaction(t)),
    };
  }

  async listAccounts(tenant: TenantContext) {
    const items = await this.prisma.financeAccount.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { code: 'asc' },
    });
    return { items: items.map((a) => this.serializeAccount(a)) };
  }

  async listInvoices(tenant: TenantContext) {
    const items = await this.prisma.financeInvoice.findMany({
      where: { organizationId: tenant.org.id },
      include: { lineItems: true, payments: true },
      orderBy: { issuedAt: 'desc' },
    });
    return { items: items.map((i) => this.serializeInvoice(i)) };
  }

  async getInvoice(tenant: TenantContext, id: string) {
    const inv = await this.prisma.financeInvoice.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: { lineItems: true, payments: true },
    });
    if (!inv) throw ApiError.notFound('Invoice not found.');
    return { invoice: this.serializeInvoice(inv) };
  }

  private async nextInvoiceNumber(orgId: string): Promise<string> {
    const year = new Date().getUTCFullYear();
    const count = await this.prisma.financeInvoice.count({ where: { organizationId: orgId } });
    let seq = count + 410;
    while (true) {
      const candidate = `INV-${year}-${String(seq).padStart(4, '0')}`;
      const exists = await this.prisma.financeInvoice.findUnique({
        where: { organizationId_invoiceNumber: { organizationId: orgId, invoiceNumber: candidate } },
      });
      if (!exists) return candidate;
      seq++;
    }
  }

  async createInvoice(tenant: TenantContext, dto: CreateInvoiceDto) {
    const dueAt = parseDate(dto.dueAt);
    if (!dueAt) throw ApiError.validation('Valid due date is required.', { dueAt: 'Invalid due date.' });
    const issuedAt = parseDate(dto.issuedAt) ?? new Date();
    const taxRate = dto.taxRate ?? 0.2;

    const lineItems = dto.lineItems.map((li) => ({
      description: li.description.trim(),
      quantity: li.quantity,
      unitPrice: li.unitPrice,
      total: Number((li.quantity * li.unitPrice).toFixed(2)),
    }));
    const subtotal = Number(lineItems.reduce((s, li) => s + li.total, 0).toFixed(2));
    const taxAmount = Number((subtotal * taxRate).toFixed(2));
    const totalAmount = Number((subtotal + taxAmount).toFixed(2));
    const invoiceNumber = await this.nextInvoiceNumber(tenant.org.id);

    const inv = await this.prisma.financeInvoice.create({
      data: {
        organizationId: tenant.org.id,
        invoiceNumber,
        counterpartyName: dto.counterpartyName.trim(),
        counterpartyEmail: dto.counterpartyEmail.trim().toLowerCase(),
        issuedAt,
        dueAt,
        subtotal,
        taxAmount,
        totalAmount,
        amountPaid: 0,
        currency: dto.currency ?? tenant.org.currency,
        status: dto.status ?? 'issued',
        lineItems: { create: lineItems },
      },
      include: { lineItems: true, payments: true },
    });

    await this.audit.logTenant(tenant, 'finance.invoice.created', `${inv.invoiceNumber} (${inv.counterpartyName})`);
    return { invoice: this.serializeInvoice(inv) };
  }

  async updateInvoice(tenant: TenantContext, id: string, dto: UpdateInvoiceDto) {
    const inv = await this.prisma.financeInvoice.findFirst({
      where: { id, organizationId: tenant.org.id },
      include: { lineItems: true, payments: true },
    });
    if (!inv) throw ApiError.notFound('Invoice not found.');

    if (dto.status && !(INVOICE_TRANSITIONS[inv.status] ?? []).includes(dto.status)) {
      throw ApiError.validation(`Cannot transition invoice from ${inv.status} to ${dto.status}.`, {
        status: `Invalid status transition from ${inv.status} to ${dto.status}.`,
      });
    }

    if (dto.payment && (inv.status === 'paid' || inv.status === 'void')) {
      throw ApiError.validation(`Cannot record payment on a ${inv.status} invoice.`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      let nextAmountPaid = num(inv.amountPaid);
      let nextStatus = dto.status ?? inv.status;

      if (dto.payment) {
        const payAmount = dto.payment.amount;
        await tx.financeInvoicePayment.create({
          data: {
            invoiceId: inv.id,
            paidAt: parseDate(dto.payment.paidAt) ?? new Date(),
            method: dto.payment.method.trim(),
            amount: payAmount,
          },
        });
        nextAmountPaid = Number((nextAmountPaid + payAmount).toFixed(2));
        if (!dto.status) {
          nextStatus = nextAmountPaid >= num(inv.totalAmount) ? 'paid' : 'partially_paid';
        }
      }

      return tx.financeInvoice.update({
        where: { id: inv.id },
        data: { amountPaid: nextAmountPaid, status: nextStatus },
        include: { lineItems: true, payments: true },
      });
    });

    await this.audit.logTenant(tenant, `finance.invoice.${updated.status}`, updated.invoiceNumber);
    return { invoice: this.serializeInvoice(updated) };
  }

  async listExpenses(tenant: TenantContext) {
    const canReadAll = hasAnyPermission(tenant.membership.permissions, ['finance.read']);
    const where: any = { organizationId: tenant.org.id };
    if (!canReadAll) {
      where.submittedByUserId = tenant.user.id;
    }
    const items = await this.prisma.financeExpense.findMany({
      where,
      orderBy: { incurredAt: 'desc' },
    });
    return { items: items.map((e) => this.serializeExpense(e)) };
  }

  async submitExpense(tenant: TenantContext, dto: CreateExpenseDto) {
    const expense = await this.prisma.financeExpense.create({
      data: {
        organizationId: tenant.org.id,
        title: dto.title.trim(),
        submittedByUserId: tenant.user.id,
        submittedBy: tenant.user.name,
        category: dto.category?.trim() || 'Operations',
        costCenter: dto.costCenter?.trim() || 'General',
        amount: Number(dto.amount),
        currency: tenant.org.currency,
        incurredAt: parseDate(dto.incurredAt) ?? new Date(),
        receiptFileName: dto.receiptFileName?.trim() || null,
        status: 'pending_approval',
      },
    });

    await this.audit.logTenant(tenant, 'finance.expense.submitted', `${expense.title} (${expense.amount} ${expense.currency})`);
    return { expense: this.serializeExpense(expense) };
  }

  async updateExpenseStatus(tenant: TenantContext, id: string, dto: UpdateExpenseDto) {
    const exp = await this.prisma.financeExpense.findFirst({
      where: { id, organizationId: tenant.org.id },
    });
    if (!exp) throw ApiError.notFound('Expense not found.');

    if (exp.submittedByUserId === tenant.user.id || (!exp.submittedByUserId && exp.submittedBy === tenant.user.name)) {
      throw ApiError.denied('You cannot approve or reject your own expense claim.');
    }

    const allowed = EXPENSE_TRANSITIONS[exp.status] ?? [];
    if (!allowed.includes(dto.status)) {
      throw ApiError.validation(`Cannot transition expense from ${exp.status} to ${dto.status}.`, {
        status: `Invalid status transition from ${exp.status} to ${dto.status}.`,
      });
    }

    const updated = await this.prisma.financeExpense.update({
      where: { id: exp.id },
      data: {
        status: dto.status,
        reviewedByUserId: tenant.user.id,
        reviewedAt: new Date(),
        rejectionReason: dto.status === 'rejected' ? dto.rejectionReason?.trim() ?? null : exp.rejectionReason,
      },
    });

    await this.audit.logTenant(tenant, `finance.expense.${dto.status}`, `${updated.title} (${updated.submittedBy})`);
    return { expense: this.serializeExpense(updated) };
  }

  async listVendors(tenant: TenantContext) {
    const items = await this.prisma.financeVendor.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { name: 'asc' },
    });
    return { items: items.map((v) => this.serializeVendor(v)) };
  }

  async createVendor(tenant: TenantContext, dto: CreateVendorDto) {
    const vendor = await this.prisma.financeVendor.create({
      data: {
        organizationId: tenant.org.id,
        name: dto.name.trim(),
        category: dto.category.trim(),
        contactEmail: dto.contactEmail.trim().toLowerCase(),
        paymentTerms: dto.paymentTerms?.trim() || 'Net 30',
        totalSpendYtd: 0,
        currency: dto.currency ?? tenant.org.currency,
        status: 'active',
      },
    });
    await this.audit.logTenant(tenant, 'finance.vendor.created', vendor.name);
    return { vendor: this.serializeVendor(vendor) };
  }

  async listBudgets(tenant: TenantContext) {
    const items = await this.prisma.financeBudget.findMany({
      where: { organizationId: tenant.org.id },
      include: { transactions: true },
      orderBy: { department: 'asc' },
    });
    return { items: items.map((b) => this.serializeBudget(b)) };
  }

  async listTransactions(tenant: TenantContext) {
    const items = await this.prisma.financeTransaction.findMany({
      where: { organizationId: tenant.org.id },
      orderBy: { date: 'desc' },
    });
    return { items: items.map((t) => this.serializeTransaction(t)) };
  }

  private async nextTransactionRef(orgId: string): Promise<string> {
    const year = new Date().getUTCFullYear();
    const count = await this.prisma.financeTransaction.count({ where: { organizationId: orgId } });
    let seq = count + 990;
    while (true) {
      const candidate = `JRN-${year}-${String(seq).padStart(3, '0')}`;
      const exists = await this.prisma.financeTransaction.findUnique({
        where: { organizationId_reference: { organizationId: orgId, reference: candidate } },
      });
      if (!exists) return candidate;
      seq++;
    }
  }

  async createTransaction(tenant: TenantContext, dto: CreateTransactionDto) {
    if (dto.budgetId) {
      const budget = await this.prisma.financeBudget.findFirst({
        where: { id: dto.budgetId, organizationId: tenant.org.id },
      });
      if (!budget) throw ApiError.notFound('Budget not found.');
    }

    const reference = await this.nextTransactionRef(tenant.org.id);
    const status = dto.status ?? 'posted';

    const txRecord = await this.prisma.$transaction(async (tx) => {
      const created = await tx.financeTransaction.create({
        data: {
          organizationId: tenant.org.id,
          reference,
          date: parseDate(dto.date) ?? new Date(),
          description: dto.description.trim(),
          accountName: dto.accountName.trim(),
          type: dto.type,
          amount: Number(dto.amount),
          currency: dto.currency ?? tenant.org.currency,
          status,
          budgetId: dto.budgetId ?? null,
        },
      });

      if (status === 'posted') {
        const account = await tx.financeAccount.findFirst({
          where: { organizationId: tenant.org.id, name: dto.accountName.trim() },
        });
        if (account) {
          const delta = dto.type === 'credit' ? Number(dto.amount) : -Number(dto.amount);
          await tx.financeAccount.update({
            where: { id: account.id },
            data: { balance: Number((num(account.balance) + delta).toFixed(2)) },
          });
        }
      }
      return created;
    });

    await this.audit.logTenant(tenant, 'finance.transaction.created', `${txRecord.reference}: ${txRecord.description}`);
    return { transaction: this.serializeTransaction(txRecord) };
  }

  async getReports(tenant: TenantContext) {
    const [invoices, expenses, budgets, transactions] = await Promise.all([
      this.prisma.financeInvoice.findMany({ where: { organizationId: tenant.org.id } }),
      this.prisma.financeExpense.findMany({ where: { organizationId: tenant.org.id } }),
      this.prisma.financeBudget.findMany({ where: { organizationId: tenant.org.id }, include: { transactions: true } }),
      this.prisma.financeTransaction.findMany({ where: { organizationId: tenant.org.id }, orderBy: { date: 'desc' } }),
    ]);

    const totalIncome = transactions
      .filter((t) => t.status === 'posted' && t.type === 'credit')
      .reduce((s, t) => s + num(t.amount), 0);
    const totalExpenses = transactions
      .filter((t) => t.status === 'posted' && t.type === 'debit')
      .reduce((s, t) => s + num(t.amount), 0);
    const outstandingReceivables = invoices
      .filter((i) => i.status !== 'paid' && i.status !== 'void')
      .reduce((s, i) => s + (num(i.totalAmount) - num(i.amountPaid)), 0);

    const expensesByCategory: Record<string, number> = {};
    for (const e of expenses) {
      expensesByCategory[e.category] = (expensesByCategory[e.category] ?? 0) + num(e.amount);
    }

    return {
      totalIncome,
      totalExpenses,
      netCashflow: totalIncome - totalExpenses,
      outstandingReceivables,
      budgetUtilization: budgets.map((b) => this.serializeBudget(b)),
      expensesByCategory,
      items: transactions.map((t) => this.serializeTransaction(t)),
    };
  }
}
