import { PrismaClient } from '@prisma/client';
import { d, loadSeed } from '../seed-util';

export default async function seedFinance(prisma: PrismaClient) {
  const accounts = loadSeed<any[]>('financeAccounts');
  const invoices = loadSeed<any[]>('financeInvoices');
  const expenses = loadSeed<any[]>('financeExpenses');
  const vendors = loadSeed<any[]>('financeVendors');
  const budgets = loadSeed<any[]>('financeBudgets');
  const transactions = loadSeed<any[]>('financeTransactions');
  const users = loadSeed<any[]>('users');

  const userByName = new Map(users.map((u) => [String(u.name).toLowerCase(), u.id]));

  for (const a of accounts) {
    const data = {
      organizationId: a.organizationId,
      code: a.code,
      name: a.name,
      type: a.type,
      balance: Number(a.balance ?? 0),
      currency: a.currency ?? 'USD',
      lastReconciledAt: d(a.lastReconciledAt) ?? new Date(),
    };
    await prisma.financeAccount.upsert({ where: { id: a.id }, update: data, create: { id: a.id, ...data } });
  }

  for (const inv of invoices) {
    const data = {
      organizationId: inv.organizationId,
      invoiceNumber: inv.invoiceNumber,
      counterpartyName: inv.counterpartyName,
      counterpartyEmail: inv.counterpartyEmail,
      issuedAt: d(inv.issuedAt) ?? new Date(),
      dueAt: d(inv.dueAt) ?? new Date(),
      subtotal: Number(inv.subtotal ?? 0),
      taxAmount: Number(inv.taxAmount ?? 0),
      totalAmount: Number(inv.totalAmount ?? 0),
      amountPaid: Number(inv.amountPaid ?? 0),
      currency: inv.currency ?? 'USD',
      status: inv.status ?? 'draft',
    };
    await prisma.financeInvoice.upsert({ where: { id: inv.id }, update: data, create: { id: inv.id, ...data } });

    await prisma.financeInvoiceLineItem.deleteMany({ where: { invoiceId: inv.id } });
    for (const [idx, li] of (inv.lineItems ?? []).entries()) {
      await prisma.financeInvoiceLineItem.create({
        data: {
          id: `${inv.id}_li_${idx + 1}`,
          invoiceId: inv.id,
          description: li.description,
          quantity: Number(li.quantity),
          unitPrice: Number(li.unitPrice),
          total: Number(li.total),
        },
      });
    }

    for (const p of inv.payments ?? []) {
      await prisma.financeInvoicePayment.upsert({
        where: { id: p.id },
        update: {
          paidAt: d(p.paidAt) ?? new Date(),
          method: p.method,
          amount: Number(p.amount),
        },
        create: {
          id: p.id,
          invoiceId: inv.id,
          paidAt: d(p.paidAt) ?? new Date(),
          method: p.method,
          amount: Number(p.amount),
        },
      });
    }
  }

  for (const e of expenses) {
    const data = {
      organizationId: e.organizationId,
      title: e.title,
      submittedByUserId: userByName.get(String(e.submittedBy).toLowerCase()) ?? null,
      submittedBy: e.submittedBy,
      category: e.category,
      costCenter: e.costCenter,
      amount: Number(e.amount ?? 0),
      currency: e.currency ?? 'USD',
      incurredAt: d(e.incurredAt) ?? new Date(),
      receiptFileName: e.receiptFileName ?? null,
      status: e.status ?? 'pending_approval',
    };
    await prisma.financeExpense.upsert({ where: { id: e.id }, update: data, create: { id: e.id, ...data } });
  }

  for (const v of vendors) {
    const data = {
      organizationId: v.organizationId,
      name: v.name,
      category: v.category,
      contactEmail: v.contactEmail,
      paymentTerms: v.paymentTerms,
      totalSpendYtd: Number(v.totalSpendYtd ?? 0),
      currency: v.currency ?? 'USD',
      status: v.status ?? 'active',
    };
    await prisma.financeVendor.upsert({ where: { id: v.id }, update: data, create: { id: v.id, ...data } });
  }

  for (const b of budgets) {
    const data = {
      organizationId: b.organizationId,
      department: b.department,
      category: b.category,
      period: b.period,
      allocatedAmount: Number(b.allocatedAmount ?? 0),
      actualAmount: Number(b.actualAmount ?? 0),
      approvalThreshold: Number(b.approvalThreshold ?? 1000),
      currency: b.currency ?? 'USD',
    };
    await prisma.financeBudget.upsert({ where: { id: b.id }, update: data, create: { id: b.id, ...data } });
  }

  for (const t of transactions) {
    const data = {
      organizationId: t.organizationId,
      reference: t.reference,
      date: d(t.date) ?? new Date(),
      description: t.description,
      accountName: t.accountName,
      type: t.type,
      amount: Number(t.amount ?? 0),
      currency: t.currency ?? 'USD',
      status: t.status ?? 'posted',
    };
    await prisma.financeTransaction.upsert({ where: { id: t.id }, update: data, create: { id: t.id, ...data } });
  }
}
