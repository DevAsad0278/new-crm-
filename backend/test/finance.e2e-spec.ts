import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './helpers';

describe('Finance module (e2e)', () => {
  let app: INestApplication;
  let jwt: JwtService;

  const cookieFor = async (userId: string) => {
    const token = await jwt.signAsync({ sub: userId });
    return `mw_session=${token}`;
  };

  beforeAll(async () => {
    app = await createTestApp();
    jwt = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns overview, accounts, invoices, vendors, budgets, transactions, and reports for org_meridian', async () => {
    const cookie = await cookieFor('user_eva');
    const server = app.getHttpServer();

    const overview = await request(server).get('/api/v1/organizations/meridian-trade/finance/overview').set('Cookie', cookie);
    expect(overview.status).toBe(200);
    expect(overview.body.accounts.length).toBeGreaterThanOrEqual(4);
    expect(overview.body.invoices.length).toBeGreaterThanOrEqual(3);
    expect(overview.body.expenses.length).toBeGreaterThanOrEqual(3);
    expect(overview.body.budgets.length).toBeGreaterThanOrEqual(3);
    expect(overview.body.transactions.length).toBeGreaterThanOrEqual(3);

    const invDetail = await request(server).get('/api/v1/organizations/org_meridian/finance/invoices/finv_001').set('Cookie', cookie);
    expect(invDetail.status).toBe(200);
    expect(invDetail.body.invoice.invoiceNumber).toBe('INV-2026-0412');

    const repRes = await request(server).get('/api/v1/organizations/org_meridian/finance/reports').set('Cookie', cookie);
    expect(repRes.status).toBe(200);
    expect(typeof repRes.body.totalIncome).toBe('number');
  });

  it('creates an invoice with sequence number and records payment transition', async () => {
    const cookie = await cookieFor('user_eva');
    const server = app.getHttpServer();

    const createRes = await request(server)
      .post('/api/v1/organizations/org_meridian/finance/invoices')
      .set('Cookie', cookie)
      .send({
        counterpartyName: 'Northbridge Partners',
        counterpartyEmail: 'ap@northbridge.example.com',
        dueAt: '2027-02-01',
        taxRate: 0.2,
        lineItems: [{ description: 'Q1 Retainer', quantity: 2, unitPrice: 5000 }],
      });
    expect(createRes.status).toBe(201);
    const inv = createRes.body.invoice;
    expect(inv.invoiceNumber).toMatch(/^INV-\d{4}-\d{4}$/);
    expect(inv.subtotal).toBe(10000);
    expect(inv.taxAmount).toBe(2000);
    expect(inv.totalAmount).toBe(12000);
    expect(inv.status).toBe('issued');

    const payRes = await request(server)
      .patch(`/api/v1/organizations/org_meridian/finance/invoices/${inv.id}`)
      .set('Cookie', cookie)
      .send({ payment: { amount: 12000, method: 'BACS Wire' } });
    expect(payRes.status).toBe(200);
    expect(payRes.body.invoice.status).toBe('paid');
    expect(payRes.body.invoice.amountPaid).toBe(12000);
  });

  it('submits expense, blocks self-approval, and allows another approver to approve', async () => {
    const evaCookie = await cookieFor('user_eva');
    const alexCookie = await cookieFor('user_alex');
    const server = app.getHttpServer();

    const submitRes = await request(server)
      .post('/api/v1/organizations/org_meridian/finance/expenses')
      .set('Cookie', evaCookie)
      .send({ title: 'Audit Workshop Travel', category: 'Travel', costCenter: 'Finance', amount: 450 });
    expect(submitRes.status).toBe(201);
    const expId = submitRes.body.expense.id;

    // Self-approval must be denied
    const selfApprove = await request(server)
      .patch(`/api/v1/organizations/org_meridian/finance/expenses/${expId}`)
      .set('Cookie', evaCookie)
      .send({ status: 'approved' });
    expect(selfApprove.status).toBe(403);
    expect(selfApprove.body.code).toBe('ACCESS_DENIED');

    // Another approver (Alex) can approve
    const approveRes = await request(server)
      .patch(`/api/v1/organizations/org_meridian/finance/expenses/${expId}`)
      .set('Cookie', alexCookie)
      .send({ status: 'approved' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.expense.status).toBe('approved');
  });

  it('computes budget actual-vs-budget from posted debit transactions', async () => {
    const cookie = await cookieFor('user_eva');
    const server = app.getHttpServer();

    const beforeRes = await request(server).get('/api/v1/organizations/org_meridian/finance/budgets').set('Cookie', cookie);
    const budBefore = beforeRes.body.items.find((b: any) => b.id === 'bud_001');
    const initialActual = budBefore.actualAmount;

    const txRes = await request(server)
      .post('/api/v1/organizations/org_meridian/finance/transactions')
      .set('Cookie', cookie)
      .send({
        description: 'Client Summit Venue',
        accountName: 'Barclays Operating GBP',
        type: 'debit',
        amount: 500,
        budgetId: 'bud_001',
      });
    expect(txRes.status).toBe(201);
    expect(txRes.body.transaction.reference).toMatch(/^JRN-\d{4}-\d{3,}$/);

    const afterRes = await request(server).get('/api/v1/organizations/org_meridian/finance/budgets').set('Cookie', cookie);
    const budAfter = afterRes.body.items.find((b: any) => b.id === 'bud_001');
    expect(budAfter.actualAmount).toBe(initialActual + 500);
  });

  it('enforces tenant isolation, permission denial, module entitlement, and validation errors', async () => {
    const linaCookie = await cookieFor('user_lina'); // org_vertex only
    const noahCookie = await cookieFor('user_noah'); // org_meridian, no finance perms
    const alexCookie = await cookieFor('user_alex'); // org_northstar has no finance module
    const evaCookie = await cookieFor('user_eva');
    const server = app.getHttpServer();

    const crossTenant = await request(server).get('/api/v1/organizations/org_meridian/finance/overview').set('Cookie', linaCookie);
    expect(crossTenant.status).toBe(403);

    const permDenied = await request(server).get('/api/v1/organizations/org_meridian/finance/overview').set('Cookie', noahCookie);
    expect(permDenied.status).toBe(403);
    expect(permDenied.body.code).toBe('ACCESS_DENIED');

    const unsubscribed = await request(server).get('/api/v1/organizations/org_northstar/finance/overview').set('Cookie', alexCookie);
    expect(unsubscribed.status).toBe(403);
    expect(unsubscribed.body.code).toBe('MODULE_NOT_SUBSCRIBED');

    const badReq = await request(server)
      .post('/api/v1/organizations/org_meridian/finance/expenses')
      .set('Cookie', evaCookie)
      .send({ title: '', amount: -10 });
    expect(badReq.status).toBe(400);
    expect(badReq.body.code).toBe('VALIDATION_ERROR');
  });
});
