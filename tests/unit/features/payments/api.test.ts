/**
 * The payments gateway: Go's paths and verbs, the cursor and filters on the lists, the id segment encoded, and the
 * answers a write gives (ADR 0074: the record as GET returns it, `204` as `null`, `201 {id}` for a create the caller
 * may not read back).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as gw from '#lib/features/payments/api.ts';
import { ChequeAllocationDto } from '#lib/api/generated/openapi-zod.ts';
import {
	fake,
	fakeCheque,
	fakeDepositSlip,
	fakeOpeningReceivable,
	fakeOrder,
	fakeReceivable
} from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const ID = '00000000-0000-4000-8000-0000000000c1';
const LEAD = '00000000-0000-4000-8000-0000000000d2';

function answer(body: unknown, status = 200) {
	const fetchMock = vi.fn().mockImplementation(() =>
		Promise.resolve(
			status === 204
				? new Response(null, { status })
				: new Response(JSON.stringify(body), {
						status,
						headers: { 'content-type': 'application/json' }
					})
		)
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const urlOf = (f: ReturnType<typeof answer>) => String(f.mock.calls[0]![0]);
const initOf = (f: ReturnType<typeof answer>) => f.mock.calls[0]![1] as RequestInit;
const bodyOf = (f: ReturnType<typeof answer>) => JSON.parse(String(initOf(f).body));

describe('receivables', () => {
	it('lists with the filters and the cursor as the query, and answers a keyset Page', async () => {
		const f = answer({
			items: [fakeReceivable({ invoice_id: ID })],
			sort: 'date:desc',
			has_more: true,
			next_cursor: 'c2'
		});
		const page = await gw.listReceivables({
			status: 'overdue',
			bucket: '31-60',
			customer_lead_id: LEAD,
			customer: 'sha',
			cursor: 'c1',
			page_size: 25
		});
		const q = new URL(urlOf(f), 'http://x').searchParams;
		expect(new URL(urlOf(f), 'http://x').pathname).toBe('/api/v1/orders/receivables');
		expect(Object.fromEntries(q)).toMatchObject({
			status: 'overdue',
			bucket: '31-60',
			customer_lead_id: LEAD,
			customer: 'sha',
			cursor: 'c1',
			page_size: '25'
		});
		expect(page).toMatchObject({ items: [{ invoice_id: ID }], has_more: true, next_cursor: 'c2' });
	});

	it('an empty list is an empty last page', async () => {
		answer({ items: [], sort: 'date:desc', has_more: false });
		await expect(gw.listReceivables()).resolves.toMatchObject({ items: [], has_more: false });
	});

	it('reads one receivable with its reminder log, the id encoded as a path segment', async () => {
		const f = answer({ ...fakeReceivable({ invoice_id: ID }), reminders: [] });
		await expect(gw.getReceivable(ID)).resolves.toMatchObject({ invoice_id: ID, reminders: [] });
		expect(urlOf(f)).toBe(`/api/v1/orders/receivables/${ID}`);
		const g = answer({ ...fakeReceivable(), reminders: [] });
		await gw.getReceivable('a/b');
		expect(urlOf(g)).toBe('/api/v1/orders/receivables/a%2Fb');
	});

	it('reads an opening receivable (owed before LeadKart) from its own resource, with its payments', async () => {
		const f = answer(fakeOpeningReceivable({ id: ID, number: 'OB-7' }));
		await expect(gw.getOpeningReceivable(ID)).resolves.toMatchObject({ id: ID, number: 'OB-7' });
		expect(urlOf(f)).toBe(`/api/v1/orders/opening-receivables/${ID}`);
	});

	// lane OA (BFF 5ab): an opening bill an import landed without a number takes one, once
	it("adds an opening bill's number (PATCH, fill-only); answers the opening, or null on a 204", async () => {
		const f = answer(fakeOpeningReceivable({ id: ID, number: 'INV-77' }));
		await expect(
			gw.fillOpeningReceivableBillNumber(ID, { bill_number: 'INV-77' })
		).resolves.toMatchObject({ id: ID, number: 'INV-77' });
		expect(urlOf(f)).toBe(`/api/v1/orders/opening-receivables/${ID}`);
		expect(initOf(f).method).toBe('PATCH');
		expect(bodyOf(f)).toEqual({ bill_number: 'INV-77' });

		answer(null, 204);
		await expect(
			gw.fillOpeningReceivableBillNumber(ID, { bill_number: 'INV-77' })
		).resolves.toBeNull();
	});

	it('cancels a wrong opening balance with its reason and command id; null on a 204', async () => {
		const f = answer(fakeOpeningReceivable({ id: ID }));
		await gw.cancelOpeningReceivable(ID, 'Wrong customer', 'c1');
		expect(urlOf(f)).toBe(`/api/v1/orders/opening-receivables/${ID}/cancellations`);
		expect(initOf(f).method).toBe('POST');
		expect(bodyOf(f)).toEqual({ reason: 'Wrong customer' });
		expect(new Headers(initOf(f).headers).get('X-Command-Id')).toBe('c1');

		answer(null, 204);
		await expect(gw.cancelOpeningReceivable(ID, 'Wrong customer', 'c1')).resolves.toBeNull();
	});

	it('a due-date change posts the new day and the reason; 204 is null, never a SchemaError', async () => {
		const f = answer(fakeReceivable({ invoice_id: ID }));
		await expect(
			gw.changeDueDate(ID, { due_on: '2026-12-20', reason: 'Customer asked' })
		).resolves.toMatchObject({ invoice_id: ID });
		expect(urlOf(f)).toBe(`/api/v1/orders/invoices/${ID}/due-date-changes`);
		expect(initOf(f).method).toBe('POST');
		expect(bodyOf(f)).toEqual({ due_on: '2026-12-20', reason: 'Customer asked' });

		answer(null, 204);
		await expect(
			gw.changeDueDate(ID, { due_on: '2026-12-20', reason: 'Customer asked' })
		).resolves.toBeNull();
	});

	it('logs a reminder and answers the created id', async () => {
		const f = answer({ id: ID }, 201);
		await expect(
			gw.logReminder(ID, { channel: 'call', note: 'Rang twice' })
		).resolves.toMatchObject({
			id: ID
		});
		expect(urlOf(f)).toBe(`/api/v1/orders/invoices/${ID}/reminders`);
		expect(bodyOf(f)).toEqual({ channel: 'call', note: 'Rang twice' });
	});
});

describe('cheques', () => {
	it('lists by view and customer with the cursor', async () => {
		const f = answer({ items: [fakeCheque({ id: ID })], sort: 'date:desc', has_more: false });
		const page = await gw.listCheques({ view: 'to_deposit', customer_lead_id: LEAD, cursor: 'c9' });
		const q = new URL(urlOf(f), 'http://x').searchParams;
		expect(new URL(urlOf(f), 'http://x').pathname).toBe('/api/v1/orders/cheques');
		expect(Object.fromEntries(q)).toMatchObject({
			view: 'to_deposit',
			customer_lead_id: LEAD,
			cursor: 'c9'
		});
		expect(page.items).toHaveLength(1);
	});

	it('reads one cheque', async () => {
		const f = answer(fakeCheque({ id: ID, state: 'bounced' }));
		await expect(gw.getCheque(ID)).resolves.toMatchObject({ id: ID, state: 'bounced' });
		expect(urlOf(f)).toBe(`/api/v1/orders/cheques/${ID}`);
	});

	it('recording a cheque answers the cheque, the bare id (cannot read it back) or null', async () => {
		const body = {
			customer_lead_id: LEAD,
			number: '004521',
			drawee_bank: 'HDFC Bank',
			drawer_name: 'Sharma Medicos',
			amount_paise: 50_000,
			cheque_date: '2026-12-10',
			allocations: []
		};
		const f = answer(fakeCheque({ id: ID }), 201);
		await expect(gw.recordCheque(body, 'c1')).resolves.toMatchObject({ id: ID });
		expect(urlOf(f)).toBe('/api/v1/orders/cheques');
		expect(bodyOf(f)).toMatchObject({ number: '004521', amount_paise: 50_000 });

		answer({ id: ID }, 201);
		await expect(gw.recordCheque(body, 'c1')).resolves.toEqual({ id: ID });

		answer(null, 204);
		await expect(gw.recordCheque(body, 'c1')).resolves.toBeNull();
	});

	it('a post-dated set goes in one request and answers every id', async () => {
		const ids = [ID, LEAD];
		const f = answer({ ids }, 201);
		await expect(
			gw.recordChequeSeries({
				customer_lead_id: LEAD,
				drawee_bank: 'HDFC Bank',
				drawer_name: 'Sharma Medicos',
				cheques: [
					{ number: '000001', cheque_date: '2027-01-10', amount_paise: 10_000 },
					{ number: '000002', cheque_date: '2027-02-10', amount_paise: 10_000 }
				],
				allocations: []
			})
		).resolves.toEqual({ ids });
		expect(urlOf(f)).toBe('/api/v1/orders/cheque-series');
		expect(bodyOf(f).cheques).toHaveLength(2);
	});

	it('what a cheque pays is replaced with a PUT; 204 is null', async () => {
		const f = answer(fakeCheque({ id: ID }));
		const req = {
			allocations: [fake(ChequeAllocationDto, { order_id: LEAD, amount_paise: 1_000 })]
		};
		await expect(gw.setChequeAllocations(ID, req)).resolves.toMatchObject({ id: ID });
		expect(urlOf(f)).toBe(`/api/v1/orders/cheques/${ID}/allocations`);
		expect(initOf(f).method).toBe('PUT');
		expect(bodyOf(f)).toEqual(req);

		answer(null, 204);
		await expect(gw.setChequeAllocations(ID, req)).resolves.toBeNull();
	});

	describe.each([
		['deposit', 'deposits', () => gw.depositCheque(ID, 'c1'), {}],
		['clear', 'clearances', () => gw.clearCheque(ID, 'c1'), {}],
		['represent', 'representations', () => gw.representCheque(ID, 'c1'), {}],
		['settle', 'settlements', () => gw.settleCheque(ID, 'c1'), {}],
		[
			'bounce',
			'bounces',
			() => gw.bounceCheque(ID, { reason: 'insufficient_funds' }, 'c1'),
			{ reason: 'insufficient_funds' }
		],
		[
			'return',
			'returns',
			() => gw.returnCheque(ID, { reason: 'Customer paid cash' }, 'c1'),
			{ reason: 'Customer paid cash' }
		],
		[
			'notice',
			'notices',
			() => gw.sendChequeNotice(ID, { sent_on: '2026-12-01', served_on: '2026-12-03' }),
			{ sent_on: '2026-12-01', served_on: '2026-12-03' }
		],
		[
			'complaint',
			'complaints',
			() => gw.fileChequeComplaint(ID, { filed_on: '2026-12-20' }),
			{ filed_on: '2026-12-20' }
		]
	])('the %s step', (_name, noun, call, body) => {
		it('posts to its noun and answers the cheque', async () => {
			const f = answer(fakeCheque({ id: ID, state: 'deposited' }));
			await expect(call()).resolves.toMatchObject({ id: ID });
			expect(urlOf(f)).toBe(`/api/v1/orders/cheques/${ID}/${noun}`);
			expect(initOf(f).method).toBe('POST');
			expect(bodyOf(f)).toEqual(body);
		});

		it('204: null', async () => {
			answer(null, 204);
			await expect(call()).resolves.toBeNull();
		});
	});

	it('the orders waiting for a token are the customer approved quotations, every page', async () => {
		const f = answer({ items: [fakeOrder({ id: ID })], sort: 'date:desc', has_more: false });
		await expect(gw.listTokenOrders(LEAD)).resolves.toMatchObject([{ id: ID }]);
		const u = new URL(urlOf(f), 'http://x');
		expect(u.pathname).toBe('/api/v1/orders/orders');
		expect(Object.fromEntries(u.searchParams)).toEqual({
			status: 'quotation_approved',
			customer_lead_id: LEAD,
			page_size: '200'
		});
	});

	it('follows the cursor, so no order that still needs its token is left out', async () => {
		const f = vi
			.fn()
			.mockResolvedValueOnce(
				Response.json({
					items: [fakeOrder()],
					sort: 'date:desc',
					has_more: true,
					next_cursor: 'c2'
				})
			)
			.mockResolvedValueOnce(
				Response.json({ items: [fakeOrder()], sort: 'date:desc', has_more: false })
			);
		vi.stubGlobal('fetch', f);
		await expect(gw.listTokenOrders(LEAD)).resolves.toHaveLength(2);
		expect(String(f.mock.calls[1]![0])).toContain('cursor=c2');
	});
});

describe('deposit slips', () => {
	it('lists page by page and reads one with its cheques', async () => {
		const f = answer({
			items: [fakeDepositSlip({ id: ID })],
			sort: 'date:desc',
			has_more: true,
			next_cursor: 'c2'
		});
		await expect(gw.listDepositSlips({ cursor: 'c1' })).resolves.toMatchObject({
			has_more: true,
			next_cursor: 'c2'
		});
		expect(urlOf(f)).toBe('/api/v1/orders/deposit-slips?cursor=c1');

		const g = answer(fakeDepositSlip({ id: ID }));
		await expect(gw.getDepositSlip(ID)).resolves.toMatchObject({ id: ID });
		expect(urlOf(g)).toBe(`/api/v1/orders/deposit-slips/${ID}`);
	});

	it('making a slip answers the slip, the bare id or null', async () => {
		const req = { bank_account_id: LEAD, cheque_ids: [ID] };
		const f = answer(fakeDepositSlip({ id: ID }), 201);
		await expect(gw.createDepositSlip(req)).resolves.toMatchObject({ id: ID });
		expect(urlOf(f)).toBe('/api/v1/orders/deposit-slips');
		answer({ id: ID }, 201);
		await expect(gw.createDepositSlip(req)).resolves.toEqual({ id: ID });
		answer(null, 204);
		await expect(gw.createDepositSlip(req)).resolves.toBeNull();
	});

	it('replaces a draft cheques with a PUT', async () => {
		const f = answer(fakeDepositSlip({ id: ID }));
		await gw.setSlipCheques(ID, { cheque_ids: [LEAD] });
		expect(urlOf(f)).toBe(`/api/v1/orders/deposit-slips/${ID}/cheques`);
		expect(initOf(f).method).toBe('PUT');
		expect(bodyOf(f)).toEqual({ cheque_ids: [LEAD] });
	});

	it.each([
		['deposits', () => gw.depositSlip(ID, {}, 'c1'), {}],
		['deposits', () => gw.depositSlip(ID, { day: '2026-12-02' }, 'c1'), { day: '2026-12-02' }],
		['clearances', () => gw.clearSlip(ID, {}, 'c1'), {}],
		[
			'clearances',
			() => gw.clearSlip(ID, { except_cheque_ids: [LEAD] }, 'c1'),
			{ except_cheque_ids: [LEAD] }
		]
	])(
		'%s: posts the day body (default empty) and answers the slip, or null on 204',
		async (noun, call, body) => {
			const f = answer(fakeDepositSlip({ id: ID }));
			await expect(call()).resolves.toMatchObject({ id: ID });
			expect(urlOf(f)).toBe(`/api/v1/orders/deposit-slips/${ID}/${noun}`);
			expect(bodyOf(f)).toEqual(body);
			answer(null, 204);
			await expect(call()).resolves.toBeNull();
		}
	);
});
