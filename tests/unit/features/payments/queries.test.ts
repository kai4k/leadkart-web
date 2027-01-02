/**
 * The payments query hooks: what each read asks Go for (and when it holds back), and what each write puts into the
 * cache and re-reads (ADR 0074: the answer is the refetch; a 204 re-reads the record's own key instead).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';

type Opts = Record<string, unknown> & {
	queryKey: unknown[];
	enabled?: boolean;
	staleTime?: number;
	queryFn: (c: { signal: AbortSignal }) => Promise<unknown>;
};
const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	query: undefined as undefined | (() => Record<string, unknown>),
	list: undefined as undefined | Record<string, unknown>
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (fn: () => Record<string, unknown>) => {
				h.query = fn;
				return {};
			}
		}
	)
);
vi.mock('#lib/hooks/index.ts', () => ({
	createInfiniteList: (o: Record<string, unknown>) => {
		h.list = o;
		return {};
	}
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast }));
const gw = vi.hoisted(() => ({
	listReceivables: vi.fn(),
	listCheques: vi.fn(),
	getReceivable: vi.fn(),
	getCheque: vi.fn(),
	getDepositSlip: vi.fn(),
	listTokenOrders: vi.fn(),
	listDepositSlips: vi.fn(),
	createDepositSlip: vi.fn(),
	setSlipCheques: vi.fn(),
	depositSlip: vi.fn(),
	clearSlip: vi.fn(),
	changeDueDate: vi.fn(),
	logReminder: vi.fn(),
	recordCheque: vi.fn(),
	recordChequeSeries: vi.fn(),
	depositCheque: vi.fn(),
	clearCheque: vi.fn(),
	representCheque: vi.fn(),
	settleCheque: vi.fn(),
	bounceCheque: vi.fn(),
	returnCheque: vi.fn(),
	setChequeAllocations: vi.fn(),
	fileChequeComplaint: vi.fn(),
	sendChequeNotice: vi.fn(),
	fillOpeningReceivableBillNumber: vi.fn()
}));
vi.mock('#lib/features/payments/api.ts', () => gw);
vi.mock('#lib/features/payments/api', () => gw);

import * as q from '#lib/features/payments/queries.ts';
import {
	fakeCheque,
	fakeDepositSlip,
	fakeReceivable,
	fakeCreatedNumber
} from '../../../support/fake/vitest.ts';

const ID = '00000000-0000-4000-8000-0000000000c1';
const LEAD = '00000000-0000-4000-8000-0000000000d2';
const signal = new AbortController().signal;

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	h.query = undefined;
	h.list = undefined;
});

const opts = () => h.query!() as Opts;
/** What a list gives `createInfiniteList`: its read (key and page read) and when it may run. */
type List = {
	read: () => { queryKey: unknown[]; queryFn: (c: unknown) => Promise<unknown> };
	enabled: () => boolean;
};

describe('the lists page through the gateway with their current filters', () => {
	it('receivables: the key carries the filters, the cursor goes to Go, `enabled` holds the read back', async () => {
		let status: 'overdue' | undefined = 'overdue';
		let on = true;
		q.receivablesList(
			() => ({ status }),
			() => on
		);
		const list = h.list as List;
		expect(list.read().queryKey).toEqual(['payments', 'receivable-list', { status: 'overdue' }]);
		status = undefined;
		expect(list.read().queryKey).not.toEqual([
			'payments',
			'receivable-list',
			{ status: 'overdue' }
		]);
		gw.listReceivables.mockResolvedValue({ items: [], has_more: false });
		await list.read().queryFn({ cursor: 'c2', signal });
		expect(gw.listReceivables).toHaveBeenCalledWith({ status: undefined, cursor: 'c2' }, signal);
		on = false;
		expect(list.enabled()).toBe(false);
	});

	it('cheques and deposit slips likewise', async () => {
		q.chequesList(() => ({ view: 'bounced' }));
		let list = h.list as List;
		expect(list.read().queryKey).toEqual(['payments', 'cheque-list', { view: 'bounced' }]);
		expect(list.enabled()).toBe(true);
		await list.read().queryFn({ cursor: 'c3', signal });
		expect(gw.listCheques).toHaveBeenCalledWith({ view: 'bounced', cursor: 'c3' }, signal);

		q.depositSlipsList();
		list = h.list as List;
		expect(list.read().queryKey).toEqual(['payments', 'slip-list', {}]);
		await list.read().queryFn({ cursor: 'c4', signal });
		expect(gw.listDepositSlips).toHaveBeenCalledWith({ cursor: 'c4' }, signal);
	});
});

describe('the one-record reads wait for an id', () => {
	it.each([
		['receivable', q.receivableQuery, gw.getReceivable, 'receivable'],
		['cheque', q.chequeQuery, gw.getCheque, 'cheque'],
		['slip', q.depositSlipQuery, gw.getDepositSlip, 'slip']
	])('%s', async (_n, make, get, segment) => {
		let id = ID;
		make(() => id);
		expect(opts().queryKey).toEqual(['payments', segment, ID]);
		expect(opts().enabled).toBe(true);
		await opts().queryFn({ signal });
		expect(get).toHaveBeenCalledWith(ID, signal);
		id = '';
		expect(opts().enabled).toBe(false);
	});
});

describe('what the Record cheque sheet allocates against is read once while the sheet is open', () => {
	it('a customer with more than one page has every due and every cheque offered', async () => {
		gw.listReceivables
			.mockResolvedValueOnce({ items: [fakeReceivable()], has_more: true, next_cursor: 'c2' })
			.mockResolvedValueOnce({ items: [fakeReceivable()], has_more: false });
		q.customerDuesQuery(() => LEAD);
		await expect(opts().queryFn({ signal })).resolves.toHaveLength(2);
		gw.listCheques
			.mockResolvedValueOnce({ items: [fakeCheque()], has_more: true, next_cursor: 'c2' })
			.mockResolvedValueOnce({ items: [fakeCheque()], has_more: false });
		q.customerChequesQuery(() => LEAD);
		await expect(opts().queryFn({ signal })).resolves.toHaveLength(2);
	});

	it('the customer dues: the customer once, never refetched under the person', async () => {
		gw.listReceivables.mockResolvedValue({ items: [fakeReceivable()], has_more: false });
		q.customerDuesQuery(() => LEAD);
		const o = opts();
		expect(o.queryKey).toEqual(['payments', 'receivable-list', 'of-customer', LEAD]);
		expect(o.staleTime).toBe(Infinity);
		expect(o.refetchOnWindowFocus).toBe(false);
		await expect(o.queryFn({ signal })).resolves.toHaveLength(1);
		expect(gw.listReceivables).toHaveBeenCalledWith(
			{ customer_lead_id: LEAD, page_size: 200, cursor: undefined },
			signal
		);
	});

	it('the token orders and the customer cheques', async () => {
		gw.listTokenOrders.mockResolvedValue([]);
		q.tokenOrdersQuery(() => LEAD);
		expect(opts().queryKey).toEqual(['payments', 'token-orders', LEAD]);
		await opts().queryFn({ signal });
		expect(gw.listTokenOrders).toHaveBeenCalledWith(LEAD, signal);

		gw.listCheques.mockResolvedValue({ items: [fakeCheque()], has_more: false });
		q.customerChequesQuery(() => LEAD);
		expect(opts().queryKey).toEqual(['payments', 'cheque-list', 'of-customer', LEAD]);
		await opts().queryFn({ signal });
		expect(gw.listCheques).toHaveBeenCalledWith(
			{ customer_lead_id: LEAD, page_size: 200, cursor: undefined },
			signal
		);
	});

	it('none of the three asks Go for "every customer" once the sheet has closed (a blank id)', () => {
		for (const make of [q.customerDuesQuery, q.tokenOrdersQuery, q.customerChequesQuery]) {
			make(() => '');
			expect(opts().enabled).toBe(false);
		}
	});
});

describe('the slip picker', () => {
	it('offers the to-deposit page without the stale cheques and says whether there is more', async () => {
		const fresh = fakeCheque({ id: ID, days_to_stale: 3 });
		const stale = fakeCheque({ days_to_stale: -1 });
		gw.listCheques.mockResolvedValue({ items: [fresh, stale], has_more: true });
		q.chequesToDepositQuery(() => true);
		expect(opts().queryKey).toEqual(['payments', 'cheque-list', 'for-slip']);
		await expect(opts().queryFn({ signal })).resolves.toEqual({ items: [fresh], more: true });
		expect(gw.listCheques).toHaveBeenCalledWith({ view: 'to_deposit', page_size: 50 }, signal);
	});

	it('is held back while the picker is closed', () => {
		q.chequesToDepositQuery(() => false);
		expect(opts().enabled).toBe(false);
	});
});

// ── Writes ──────────────────────────────────────────────────────────

const LISTS = {
	receivables: ['payments', 'receivable-list'],
	receivable: ['payments', 'receivable'],
	cheques: ['payments', 'cheque-list'],
	cheque: ['payments', 'cheque'],
	slips: ['payments', 'slip-list'],
	tokens: ['payments', 'token-orders'],
	orders: ['orders']
};
const MONEY = [LISTS.receivables, LISTS.receivable, LISTS.orders];

function run(make: () => unknown, vars: unknown) {
	const invalidated: unknown[][] = [];
	vi.spyOn(h.qc, 'invalidateQueries').mockImplementation((f) => {
		invalidated.push([...(f?.queryKey ?? [])]);
		return Promise.resolve();
	});
	const observer = make() as MutationObserver<unknown, Error, unknown>;
	return {
		observer,
		invalidated,
		go: () => observer.mutate(vars)
	};
}

// lane OA (BFF 5ab): the answer is the opening; what lists its number and "Complete your data" re-read
describe("an opening bill's number", () => {
	it('writes the opening into its own entry and re-reads the Due lists and the completeness count', async () => {
		const opening = fakeCreatedNumber({ id: ID, number: 'INV-77' });
		gw.fillOpeningReceivableBillNumber.mockResolvedValue(opening);
		const m = run(q.fillOpeningBillNumberMutation, { id: ID, req: { bill_number: 'INV-77' } });
		await m.go();
		expect(gw.fillOpeningReceivableBillNumber).toHaveBeenCalledWith(ID, { bill_number: 'INV-77' });
		expect(h.qc.getQueryData(['payments', 'opening', ID])).toEqual(opening);
		expect(m.invalidated).toEqual(expect.arrayContaining([LISTS.receivables, ['completeness']]));
		expect(toast.success).toHaveBeenCalledWith('Bill number added', undefined);
	});
});

describe('a cheque step writes the cheque into its own entry and refreshes the lists', () => {
	it.each([
		['deposit', q.depositChequeMutation, gw.depositCheque, 'Cheque deposited', false, false],
		[
			'clear',
			q.clearChequeMutation,
			gw.clearCheque,
			'Cheque cleared. An order waiting for its advance moves on in a moment.',
			true,
			false
		],
		[
			'represent',
			q.representChequeMutation,
			gw.representCheque,
			'Cheque back in hand',
			true,
			false
		],
		['settle', q.settleChequeMutation, gw.settleCheque, 'Marked as settled', false, false]
	])('%s (errors are toasted, not inline)', async (_n, make, call, copy, money, inline) => {
		const cheque = fakeCheque({ id: ID });
		call.mockResolvedValue(cheque);
		const m = run(make, { id: ID, commandId: 'c1' });
		await m.go();
		expect(call).toHaveBeenCalledWith(ID, 'c1');
		expect(h.qc.getQueryData(['payments', 'cheque', ID])).toEqual(cheque);
		expect(m.invalidated).toContainEqual(LISTS.cheques);
		for (const k of MONEY) expect(m.invalidated.some((i) => i.join() === k.join())).toBe(money);
		expect(m.invalidated).not.toContainEqual(['payments', 'cheque', ID]);
		expect(toast.success).toHaveBeenCalledWith(copy, undefined);
		expect(m.observer.options.meta).toBe(inline ? {} : undefined);
	});

	it.each([
		[
			'bounce',
			q.bounceChequeMutation,
			gw.bounceCheque,
			{ id: ID, req: { reason: 'technical' }, commandId: 'c1' },
			true,
			false
		],
		[
			'return',
			q.returnChequeMutation,
			gw.returnCheque,
			{ id: ID, req: { reason: 'x' }, commandId: 'c1' },
			true,
			false
		],
		[
			'allocate',
			q.setChequeAllocationsMutation,
			gw.setChequeAllocations,
			{ id: ID, req: { allocations: [] } },
			true,
			true
		],
		[
			'complaint',
			q.complaintChequeMutation,
			gw.fileChequeComplaint,
			{ id: ID, req: {} },
			false,
			false
		],
		[
			'notice',
			q.noticeChequeMutation,
			gw.sendChequeNotice,
			{ id: ID, req: { sent_on: '2026-12-01' } },
			false,
			false
		]
	])('%s (the form shows errors inline)', async (_n, make, call, vars, money, tokens) => {
		call.mockResolvedValue(fakeCheque({ id: ID }));
		const m = run(make, vars);
		await m.go();
		const { req, commandId } = vars as { req: unknown; commandId?: string };
		expect(call).toHaveBeenCalledWith(ID, req, ...(commandId ? [commandId] : []));
		for (const k of MONEY) expect(m.invalidated.some((i) => i.join() === k.join())).toBe(money);
		expect(m.invalidated.some((i) => i.join() === LISTS.tokens.join())).toBe(tokens);
		expect(m.observer.options.meta).toMatchObject({ skipErrorToast: true });
	});

	it('204: the cheque entry is re-read, not written', async () => {
		gw.clearCheque.mockResolvedValue(null);
		const m = run(q.clearChequeMutation, { id: ID, commandId: 'c1' });
		await m.go();
		expect(h.qc.getQueryData(['payments', 'cheque', ID])).toBeUndefined();
		expect(m.invalidated).toContainEqual(['payments', 'cheque', ID]);
	});
});

describe('a slip step writes the slip and refreshes the cheque register', () => {
	it.each([
		[
			'set cheques',
			q.setSlipChequesMutation,
			gw.setSlipCheques,
			{ id: ID, req: { cheque_ids: [] } },
			'Slip changed',
			false
		],
		[
			'deposit',
			q.depositSlipMutation,
			gw.depositSlip,
			{ id: ID, commandId: 'c1' },
			'Slip deposited',
			false
		],
		[
			'clear',
			q.clearSlipMutation,
			gw.clearSlip,
			{ id: ID, commandId: 'c1' },
			'Cheques cleared',
			true
		]
	])('%s', async (_n, make, call, vars, copy, money) => {
		const slip = fakeDepositSlip({ id: ID });
		call.mockResolvedValue(slip);
		const m = run(make, vars);
		await m.go();
		expect(h.qc.getQueryData(['payments', 'slip', ID])).toEqual(slip);
		for (const k of [LISTS.slips, LISTS.cheques, LISTS.cheque])
			expect(m.invalidated).toContainEqual(k);
		// only a clearance pays orders: the receivables and orders refresh with it
		for (const k of MONEY) expect(m.invalidated.some((i) => i.join() === k.join())).toBe(money);
		expect(toast.success).toHaveBeenCalledWith(copy, undefined);
		expect(m.observer.options.meta).toMatchObject({ skipErrorToast: true });
	});

	it('the clear step passes the cheques the bank did not pay; a 204 re-reads the slip', async () => {
		gw.clearSlip.mockResolvedValue(null);
		const m = run(q.clearSlipMutation, {
			id: ID,
			req: { except_cheque_ids: [LEAD] },
			commandId: 'c1'
		});
		await m.go();
		expect(gw.clearSlip).toHaveBeenCalledWith(ID, { except_cheque_ids: [LEAD] }, 'c1');
		expect(m.invalidated).toContainEqual(['payments', 'slip', ID]);
	});

	it('making a slip refreshes the slips and the register, with no entry of its own to write', async () => {
		gw.createDepositSlip.mockResolvedValue({ id: ID });
		const m = run(q.createDepositSlipMutation, {
			req: { bank_account_id: LEAD, cheque_ids: [ID] }
		});
		await m.go();
		expect(m.invalidated).toEqual([LISTS.slips, LISTS.cheques]);
		expect(toast.success).toHaveBeenCalledWith('Deposit slip made', undefined);
	});
});

describe('the receivable and the cheque log', () => {
	it.each([
		[
			'due date',
			q.changeDueDateMutation,
			gw.changeDueDate,
			{ id: ID, req: { due_on: '2026-12-20', reason: 'r' } },
			'Due date moved'
		],
		[
			'reminder',
			q.logReminderMutation,
			gw.logReminder,
			{ id: ID, req: { channel: 'call' } },
			'Reminder logged'
		]
	])('a %s re-reads the receivable and its list', async (_n, make, call, vars, copy) => {
		call.mockResolvedValue({ id: ID });
		const m = run(make, vars);
		await m.go();
		expect(call).toHaveBeenCalledWith(ID, vars.req);
		expect(m.invalidated).toEqual([['payments', 'receivable', ID], LISTS.receivables]);
		expect(toast.success).toHaveBeenCalledWith(copy, undefined);
	});

	it.each([
		['one cheque', q.recordChequeMutation, gw.recordCheque, 'Cheque logged'],
		['a post-dated set', q.recordChequeSeriesMutation, gw.recordChequeSeries, 'Cheques logged']
	])(
		'logging %s refreshes the register, the invoices it covers and the token orders',
		async (_n, make, call, copy) => {
			call.mockResolvedValue({ id: ID });
			const m = run(make, { req: { number: '000001' }, commandId: 'c1' });
			await m.go();
			expect(call).toHaveBeenCalledWith(
				...[{ number: '000001' }, ...(make === q.recordChequeMutation ? ['c1'] : [])]
			);
			expect(m.invalidated).toEqual([
				LISTS.cheques,
				LISTS.receivables,
				LISTS.receivable,
				LISTS.tokens
			]);
			expect(toast.success).toHaveBeenCalledWith(copy, undefined);
		}
	);

	it('a failed write toasts nothing as a success and re-reads nothing', async () => {
		gw.recordCheque.mockRejectedValue(new Error('boom'));
		const m = run(q.recordChequeMutation, { req: {} });
		await m.go().catch(() => undefined);
		expect(toast.success).not.toHaveBeenCalled();
		expect(m.invalidated).toEqual([]);
	});
});
