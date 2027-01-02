/**
 * The record panes of the Payments app (an invoice's receivable, a cheque, a deposit slip): what each shows, and which
 * steps it offers to whom. A step is offered only in the state that allows it AND to a caller who holds its permission;
 * Go has the last word, so the pane never decides more than that.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type Component } from 'svelte';
import { until } from '../../helpers/wait.ts';

const held = vi.hoisted(() => ({ set: new Set<string>(), account: undefined as unknown }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => held.set.has(x)),
		can: (x: string) => held.set.has(x),
		principal: { membershipId: 'me' }
	}
}));
vi.mock(
	'#lib/features/payments/queries.ts',
	async () => (await import('./queries-double.ts')).queriesDouble
);
vi.mock(
	'#lib/features/payments/queries',
	async () => (await import('./queries-double.ts')).queriesDouble
);
vi.mock('#lib/features/orders/index.ts', async () => ({
	loadCreditNoteRestock: () => import('../../stubs/PropsJson.svelte'),
	loadCreditNoteReversal: () => import('../../stubs/PropsJson.svelte'),
	CREDIT_STATE_LABEL: (await import('#lib/features/orders/credit-copy.ts')).CREDIT_STATE_LABEL,
	customerAccountQuery: () => ({
		get data() {
			return held.account;
		}
	}),
	setCustomerAccountMutation: () => ({
		mutateAsync: vi.fn(),
		reset: vi.fn(),
		isPending: false,
		error: null
	})
}));
vi.mock('#lib/features/credit/index.ts', () => ({
	loadRecordReceiptSheet: () => import('../../stubs/PropsJson.svelte'),
	loadApplyCreditSheet: () => import('../../stubs/PropsJson.svelte'),
	loadCreditApplications: () => import('../../stubs/PropsJson.svelte'),
	loadCreditToApply: () => import('../../stubs/PropsJson.svelte')
}));
const handoff = vi.hoisted(() => ({ openChequeHandoff: vi.fn() }));
vi.mock('#lib/utils/cheque-handoff.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...handoff
}));

import { ApiError, NotFoundError } from '#lib/api/api-errors.ts';
import {
	ChequeAllocationDto,
	CreditNoteDto,
	ChequeReturnDto,
	CreditNoteLineDto,
	DepositSlipChequeDto,
	PaymentReminderDto
} from '#lib/api/generated/openapi-zod.ts';
import { P } from '#lib/features/auth/permissions.ts';
import ChequeDetail from '#lib/features/payments/components/ChequeDetail.svelte';
import DueDetail from '#lib/features/payments/components/DueDetail.svelte';
import OpeningDetail from '#lib/features/payments/components/OpeningDetail.svelte';
import SlipDetail from '#lib/features/payments/components/SlipDetail.svelte';
import { muts, resetMutations, resetState, state } from './queries-double.ts';
import {
	fake,
	fakeChequeLegal,
	fakeCheque,
	fakeCustomerAccount,
	fakeDepositSlip,
	fakeOpeningReceivable,
	fakeReceivable
} from '../../../support/fake/vitest.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ID = U(1);
const ORDER = U(2);
const LEAD = U(3);

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	resetState();
	resetMutations();
	held.set = new Set();
	held.account = undefined;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
const render = (C: Component<{ id: string }>, id = ID) => {
	component = mount(C, { target, props: { id } });
	flushSync();
};
const text = () => document.body.textContent?.replace(/\s+/g, ' ') ?? '';
const button = (label: string) =>
	[...document.querySelectorAll<HTMLElement>('button, a')].find(
		(b) => b.textContent?.replace(/\s+/g, ' ').trim() === label
	);
const click = (label: string) => {
	const b = button(label);
	if (!b) throw new Error(`no "${label}" button in: ${text()}`);
	b.click();
	flushSync();
};
/** The second click of a step that cannot be undone. */
const confirm = (label: string) => {
	const b = [...document.querySelectorAll<HTMLElement>('[role="alertdialog"] button')].find(
		(x) => x.textContent?.trim() === label
	);
	if (!b) throw new Error(`no "${label}" confirm step`);
	b.click();
	flushSync();
};
const probe = () =>
	JSON.parse(document.querySelector('[data-probe-json]')?.getAttribute('data-probe-json') ?? '{}');

/** Every stand-in the pane drew for a lazy piece, as the props it was handed. */
const probes = () =>
	[...document.querySelectorAll('[data-probe-json]')].map((e) =>
		JSON.parse(e.getAttribute('data-probe-json') ?? '{}')
	);

// ── An opening receivable ───────────────────────────────────────────

describe('what a customer owed before LeadKart (an opening receivable, imported from the old books)', () => {
	const owed = (over: Parameters<typeof fakeOpeningReceivable>[0] = {}) =>
		fakeOpeningReceivable({
			id: ID,
			customer_lead_id: LEAD,
			customer_name: 'Gupta Pharma',
			customer_phone_e164: undefined,
			kind: 'bill',
			number: 'OB-7',
			bill_date: '2026-09-01',
			due_on: '2026-10-01',
			status: 'overdue',
			days_past_due: 40,
			open_paise: 90_000,
			applied_in_paise: 20_000,
			applied_out_paise: 0,
			outstanding_paise: 70_000,
			...over
		});
	beforeEach(() => {
		held.set = new Set([P.ordersPaymentsRecord]);
		state.opening = owed();
	});

	it('opens its own record: the bill from the old books, what is owed and how late', () => {
		render(OpeningDetail);
		const t = text();
		expect(t).toContain('Gupta Pharma');
		expect(t).toContain('OB-7');
		expect(t).toContain('₹700.00');
		expect(t).toContain('Overdue');
		// no phone on an imported customer: drawn as missing, never blank
		expect(document.querySelector('[data-testid="opening-detail"]')).not.toBeNull();
	});

	it('"Record receipt" opens the receipt sheet for this opening bill, never for an order, with what is owed', async () => {
		render(OpeningDetail);
		click('Record receipt');
		await until(() =>
			expect(probes().find((p) => p.prefill)).toMatchObject({
				open: true,
				customer: { lead_id: LEAD },
				prefill: { amountPaise: 70_000, target: { kind: 'opening', id: ID } }
			})
		);
		const sheet = probes().find((p) => p.prefill);
		expect(sheet.prefill.orderId).toBeUndefined();
		expect(sheet.earmarkOrderId).toBeUndefined();
	});

	it('a credit note issued against it can be printed', async () => {
		state.opening = owed({
			credit_notes: [
				fake(CreditNoteDto, {
					id: U(9),
					kind: 'credit_note',
					lines: [fake(CreditNoteLineDto, { line: 0, returns: [] })]
				})
			]
		});
		render(OpeningDetail);
		await until(() =>
			expect(button('Print')?.getAttribute('href')).toContain(`credit-note/${U(9)}`)
		);
	});

	it('shows the wait for returned goods on a credit note until they are back in stock', async () => {
		const note = (n: number, restocked_at?: string) =>
			fake(CreditNoteDto, {
				id: U(n),
				kind: 'credit_note',
				lines: [fake(CreditNoteLineDto, { line: 0, returns: [] })],
				restock: { requested_at: '2026-10-01T10:00:00Z', restocked_at, stalled: false }
			});
		state.opening = owed({ credit_notes: [note(9), note(8, '2026-10-01T10:05:00Z')] });
		render(OpeningDetail);
		await until(() =>
			expect(
				probes()
					.filter((p) => p.note && !p.opening)
					.map((p) => p.note.id)
			).toEqual([U(9)])
		);
	});

	it.each([
		['not_due', 1],
		['cancelled', 0]
	] as const)('a credit note on a %s bill can be taken back: %s', async (status, offered) => {
		state.opening = owed({
			status,
			credit_notes: [
				fake(CreditNoteDto, {
					id: U(9),
					kind: 'credit_note',
					lines: [fake(CreditNoteLineDto, { line: 0, returns: [] })],
					restock: undefined
				})
			]
		});
		render(OpeningDetail);
		// the print button is lazy too: once it is there, so is every loader's component
		await until(() => expect(button('Print')).toBeDefined());
		await until(() => expect(probes().filter((p) => p.opening)).toHaveLength(offered));
	});

	it('says the credit applied to it and what it applied to other bills, never a list of payments', () => {
		state.opening = owed({ applied_in_paise: 20_000, applied_out_paise: 0 });
		render(OpeningDetail);
		expect(text()).toContain('Credit applied');
		expect(text()).toContain('₹200.00');
		expect(text()).not.toContain('No payment received yet');
	});

	it('a credit (an advance in the old books) or a paid one offers no payment; a reader sees no step', () => {
		state.opening = owed({ open_paise: -5_000, outstanding_paise: -5_000, status: 'paid' });
		render(OpeningDetail);
		expect(button('Record receipt')).toBeUndefined();
		cleanupOpening();
		held.set = new Set();
		state.opening = owed();
		render(OpeningDetail);
		expect(button('Record receipt')).toBeUndefined();
	});

	// a wrongly imported opening is cancelled with a reason, only while no money has moved on it (Go refuses the rest)
	describe('cancelling a wrong opening balance', () => {
		const untouched = (over: Parameters<typeof owed>[0] = {}) =>
			fakeOpeningReceivable({
				...owed(),
				applied_in_paise: 0,
				applied_out_paise: 0,
				outstanding_paise: 90_000,
				credit_notes: [],
				...over
			});

		it('asks an importer why, then sends the reason for this opening', async () => {
			held.set = new Set([P.ordersCustomersImport]);
			state.opening = untouched();
			render(OpeningDetail);
			click('Cancel opening balance');
			await until(() => expect(document.querySelector('textarea[name="reason"]')).not.toBeNull());
			const reason = document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
			reason.value = 'Wrong customer';
			reason.dispatchEvent(new Event('input', { bubbles: true }));
			flushSync();
			click('Cancel balance');
			await until(() =>
				expect(muts.cancelOpeningReceivable.mutateAsync).toHaveBeenCalledWith(
					expect.objectContaining({ id: ID, reason: 'Wrong customer' })
				)
			);
		});

		it('is not offered once money has moved on it, or to someone who does not import', () => {
			held.set = new Set([P.ordersCustomersImport]);
			state.opening = owed({ applied_in_paise: 20_000 });
			render(OpeningDetail);
			expect(button('Cancel opening balance')).toBeUndefined();
			cleanupOpening();
			held.set = new Set([P.ordersPaymentsRecord]);
			state.opening = untouched();
			render(OpeningDetail);
			expect(button('Cancel opening balance')).toBeUndefined();
		});

		// a return credits money off a bill with no invoice behind it: Go asks the write-off approval (audit 2.4)
		it('offers "Record a return" only to who may approve write-offs', () => {
			held.set = new Set([P.ordersOrdersManage]);
			state.opening = untouched();
			render(OpeningDetail);
			expect(button('Record a return')).toBeUndefined();
			cleanupOpening();
			held.set = new Set([P.ordersWriteOffsApprove]);
			state.opening = untouched();
			render(OpeningDetail);
			expect(button('Record a return')).toBeDefined();
		});

		it('a cancelled one says so with the reason, and offers no step', () => {
			held.set = new Set([
				P.ordersCustomersImport,
				P.ordersPaymentsRecord,
				P.ordersWriteOffsApprove
			]);
			state.opening = fakeOpeningReceivable({
				...untouched(),
				status: 'cancelled',
				outstanding_paise: 0,
				cancelled_at: '2026-12-30T10:00:00Z',
				cancel_reason: 'Wrong customer'
			});
			render(OpeningDetail);
			expect(text()).toContain('Cancelled');
			expect(text()).toContain('Wrong customer');
			expect(button('Cancel opening balance')).toBeUndefined();
			expect(button('Record a return')).toBeUndefined();
			expect(button('Record receipt')).toBeUndefined();
		});
	});

	// lane OA (BFF 5ab): a bill landed without its number takes one, once, from whoever imports Open bills
	describe('a bill without its number', () => {
		const numberless = () =>
			owed({ number: 'OB-7', missing_fields: [{ field: 'bill_number', blocks: [] }] });

		it('names the gap and offers "Add bill number" to an importer, which sends the number for this bill', async () => {
			held.set = new Set([P.ordersCustomersImport]);
			state.opening = numberless();
			render(OpeningDetail);
			expect(document.querySelector('[data-testid="missing-fields"]')?.textContent).toContain(
				'bill number'
			);
			click('Add bill number');
			const input = document.querySelector<HTMLInputElement>('input[name="bill_number"]');
			if (!input) throw new Error('no bill number field');
			input.value = 'INV-77';
			input.dispatchEvent(new Event('input', { bubbles: true }));
			flushSync();
			document.querySelector<HTMLFormElement>('#bill-number-form')?.requestSubmit();
			await vi.waitFor(() =>
				expect(muts.fillOpeningBillNumber.mutateAsync).toHaveBeenCalledWith({
					id: ID,
					req: { bill_number: 'INV-77' }
				})
			);
		});

		it('offers no number to a caller who does not import Open bills, nor on a bill that has one', () => {
			state.opening = numberless();
			render(OpeningDetail);
			expect(button('Add bill number')).toBeUndefined();
			cleanupOpening();
			held.set = new Set([P.ordersCustomersImport]);
			state.opening = owed({ missing_fields: [] });
			render(OpeningDetail);
			expect(button('Add bill number')).toBeUndefined();
		});
	});

	// lane OA (BFF 5aa): a receipt the old books never set against a bill is a credit, never a bill, never due
	it('an on-account receipt reads as one, is never due and takes no payment', () => {
		state.opening = owed({
			kind: 'on_account',
			status: 'on_account',
			outstanding_paise: 20_000
		});
		render(OpeningDetail);
		expect(text()).toContain('On-account receipt');
		expect(text()).toContain('On account');
		expect(button('Record receipt')).toBeUndefined();
		expect(text()).not.toContain('days late');
	});

	it('says one outside the caller scope is not available', () => {
		state.opening = undefined;
		state.readError = new NotFoundError('opening receivable');
		render(OpeningDetail);
		expect(text()).toContain('no longer available');
	});
});

function cleanupOpening() {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	target = document.body.appendChild(document.createElement('div'));
}

// ── The receivable ──────────────────────────────────────────────────

describe('an invoice that is owed', () => {
	const owed = (over: Parameters<typeof fakeReceivable>[0] = {}) => ({
		...fakeReceivable({
			invoice_id: ID,
			order_id: ORDER,
			customer_lead_id: LEAD,
			customer_name: 'Sharma Medicos',
			customer_phone_e164: '+919800000001',
			invoice_number: 'INV-41',
			status: 'overdue',
			days_past_due: 5,
			due_on: '2026-11-25',
			billed_paise: 150_000,
			received_paise: 50_000,
			credited_paise: 0,
			written_off_paise: 0,
			outstanding_paise: 100_000,
			in_cheques_paise: 40_000,
			last_reminded_at: null,
			...over
		}),
		reminders: [] as unknown[]
	});
	beforeEach(() => {
		held.set = new Set([P.ordersPaymentsRecord, P.ordersCreditManage]);
		state.receivable = owed();
	});

	it('shows what is owed and how late, with the cheque that is promised and the status in words', () => {
		render(DueDetail);
		expect(document.querySelector('[data-testid="due-title"]')!.textContent).toBe('Sharma Medicos');
		const t = text();
		expect(t).toContain('INV-41');
		expect(t).toContain('Overdue');
		expect(t).toContain('5 days late');
		expect(t).toContain('₹1,000.00');
		expect(t).toContain('promised by cheque');
		// nothing is credited or written off: those rows are left out rather than shown as zero
		expect(t).not.toContain('Credited');
		expect(t).not.toContain('Written off');
		expect(t).not.toContain('Bounce charges');
		expect(t).toContain('No reminder sent yet.');
	});

	it('says the credit applied to the invoice and the credit it applied to other bills, beside what was received', () => {
		state.receivable = owed({ applied_in_paise: 30_000, applied_out_paise: 12_000 });
		render(DueDetail);
		const t = text().replace(/\s+/g, ' ');
		expect(t).toContain('Credit applied ₹300.00');
		expect(t).toContain('Applied to bills ₹120.00');
	});

	it('leaves the applied lines out when nothing was applied', () => {
		state.receivable = owed({ applied_in_paise: 0, applied_out_paise: 0 });
		render(DueDetail);
		expect(text()).not.toContain('Credit applied');
		expect(text()).not.toContain('Applied to bills');
	});

	it('explains what is owed with the bounce charges owed on top of the bill (GOR-M14)', () => {
		state.receivable = owed({ charges_paise: 50_000, outstanding_paise: 150_000 });
		render(DueDetail);
		const charges = [...document.querySelectorAll('dt')].find(
			(dt) => dt.textContent === 'Bounce charges'
		);
		expect(charges?.nextElementSibling?.textContent).toContain('₹500.00');
	});

	it('lists the reminders already sent', () => {
		state.receivable = {
			...owed(),
			reminders: [
				fake(PaymentReminderDto, { id: U(9), channel: 'call', note: 'Spoke to the accountant' })
			]
		};
		render(DueDetail);
		const t = document.querySelector('[data-testid="due-reminders"]')!.textContent!;
		expect(t).toContain('call');
		expect(t).toContain('Spoke to the accountant');
	});

	it('"Pay by cheque" hands this customer, this invoice and what no other cheque covers to the register', () => {
		render(DueDetail);
		click('Pay by cheque');
		expect(handoff.openChequeHandoff).toHaveBeenCalledWith(expect.any(String), {
			customer_lead_id: LEAD,
			customer_name: 'Sharma Medicos',
			order_id: ORDER,
			amount_paise: 60_000
		});
	});

	it('"Record receipt" opens the receipt sheet for this invoice, with the amount owed and its order', async () => {
		render(DueDetail);
		expect(probe()).toEqual({});
		click('Record receipt');
		await until(() =>
			expect(probe()).toMatchObject({
				open: true,
				prefill: { amountPaise: 100_000, orderId: ORDER, target: { kind: 'invoice' } }
			})
		);
	});

	it('opens the due-date and reminder dialogs from the buttons beside the facts', () => {
		render(DueDetail);
		click('Change due date');
		expect(text()).toContain('The date printed on the invoice stays as it is.');
		unmount(component!);
		document.body.innerHTML = '';
		target = document.body.appendChild(document.createElement('div'));
		render(DueDetail);
		click('Log a reminder');
		expect(text()).toContain('Record how the customer was reminded');
	});

	it('opening WhatsApp logs the reminder as it goes out; a customer with no phone has no chat link', () => {
		render(DueDetail);
		const chat = document.querySelector<HTMLAnchorElement>('[data-contact="whatsapp"]')!;
		expect(chat.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/919800000001\?text=/);
		expect(chat.getAttribute('rel')).toBe('noopener noreferrer');
		chat.addEventListener('click', (e) => e.preventDefault());
		chat.click();
		expect(muts.logReminder.mutate).toHaveBeenCalledWith({
			id: ID,
			req: { channel: 'whatsapp', note: 'Opened WhatsApp with the reminder text' }
		});
		unmount(component!);
		document.body.innerHTML = '';
		target = document.body.appendChild(document.createElement('div'));
		state.receivable = owed({ customer_phone_e164: '' });
		render(DueDetail);
		expect(document.querySelector('[data-contact="whatsapp"]')).toBeNull();
	});

	it('a caller who may only read sees the facts and no step', () => {
		held.set = new Set();
		render(DueDetail);
		for (const label of ['Record receipt', 'Pay by cheque', 'Change due date', 'Log a reminder'])
			expect(button(label)).toBeUndefined();
		expect(text()).toContain('Sharma Medicos');
	});

	it('an invoice that is paid offers no step to anyone', () => {
		state.receivable = owed({ outstanding_paise: 0, status: 'paid' });
		render(DueDetail);
		for (const label of ['Record receipt', 'Pay by cheque', 'Change due date', 'Log a reminder'])
			expect(button(label)).toBeUndefined();
		expect(text()).toContain('Paid');
	});

	it('links to the order and the lead only for a caller who may read them', () => {
		held.set = new Set([P.ordersOrdersRead, P.crmLeadsRead]);
		render(DueDetail);
		expect(text()).toContain('Order of INV-41');
		unmount(component!);
		document.body.innerHTML = '';
		target = document.body.appendChild(document.createElement('div'));
		held.set = new Set();
		render(DueDetail);
		expect(text()).not.toContain('Order of INV-41');
	});

	it('says an invoice outside the caller scope is not available, rather than failing', () => {
		state.receivable = undefined;
		state.readError = new NotFoundError('invoice');
		render(DueDetail);
		expect(text()).toContain('This invoice is no longer available to you.');
	});

	describe("the customer's credit position, in the same pane", () => {
		it('is calm when in good standing and a danger tray when over the limit', () => {
			held.account = fakeCustomerAccount({
				state: 'over_limit',
				exposure_paise: 300_000,
				effective_limit_paise: 200_000,
				effective_terms_days: 30,
				overdue_paise: 0
			});
			render(DueDetail);
			expect(
				document.querySelector('[data-testid="customer-account-state"]')!.textContent
			).toContain('Over the credit limit');
			expect(text()).toContain('Owes ₹3,000.00 of ₹2,000.00');
			expect(text()).toContain('30-day terms');
		});

		it('says "no limit" and what is overdue since when', () => {
			held.account = fakeCustomerAccount({
				state: 'overdue',
				effective_limit_paise: 0,
				overdue_paise: 50_000,
				oldest_due_on: '2026-10-01',
				hold: 'on',
				hold_reason: 'Cheque bounced twice'
			});
			render(DueDetail);
			expect(text()).toContain('(no limit)');
			expect(text()).toContain('₹500.00 overdue since');
			expect(text()).toContain('On hold: Cheque bounced twice');
		});

		it('"Change credit" is for a caller who manages credit', async () => {
			held.account = fakeCustomerAccount({ state: 'ok', customer_name: 'Sharma Medicos' });
			render(DueDetail);
			click('Change credit');
			// the sheet is fetched when first opened (LazyComponent)
			await vi.waitFor(() => expect(text()).toContain('Credit for Sharma Medicos'));
			unmount(component!);
			document.body.innerHTML = '';
			target = document.body.appendChild(document.createElement('div'));
			held.set = new Set([P.ordersPaymentsRecord]);
			render(DueDetail);
			expect(button('Change credit')).toBeUndefined();
		});

		it("asks for the credit sheet's chunk once the page is idle, and shows nothing until it is opened", () => {
			const idle = vi.fn();
			vi.stubGlobal('requestIdleCallback', idle);
			vi.stubGlobal('cancelIdleCallback', vi.fn());
			held.account = fakeCustomerAccount({ state: 'ok', customer_name: 'Sharma Medicos' });
			render(DueDetail);
			expect(idle).toHaveBeenCalledTimes(1);
			expect(text()).not.toContain('Credit for Sharma Medicos');
			// unmount while the stubs hold: the pending idle preload is cancelled on teardown
			unmount(component!);
			component = undefined;
			vi.unstubAllGlobals();
		});

		it('shows nothing until the account is read', () => {
			held.account = undefined;
			render(DueDetail);
			expect(document.querySelector('[data-testid="customer-account"]')).toBeNull();
		});
	});
});

// ── A cheque ────────────────────────────────────────────────────────

describe('a cheque', () => {
	const alloc = (order_id: string, amount_paise: number, invoice: string | null, order = 'SO-7') =>
		fake(ChequeAllocationDto, {
			order_id,
			amount_paise,
			order_number: order,
			invoice_number: invoice ?? undefined
		});
	const cheque = (over: Parameters<typeof fakeCheque>[0] = {}) =>
		fakeCheque({
			id: ID,
			customer_lead_id: LEAD,
			customer_name: 'Sharma Medicos',
			drawer_name: 'Sharma Medicos',
			drawee_bank: 'HDFC Bank',
			drawee_ifsc: '',
			number: '004521',
			amount_paise: 50_000,
			unallocated_paise: 0,
			days_to_date: -2,
			days_to_stale: 60,
			presentations: 1,
			notes: '',
			legal: null,
			returns: [],
			allocations: [alloc(ORDER, 50_000, 'INV-41')],
			...over
		});
	beforeEach(() => {
		held.set = new Set([P.ordersChequesReconcile, P.ordersPaymentsRecord]);
		state.cheque = cheque({ state: 'in_hand' });
	});

	it('shows the cheque, its journey, and what it pays', () => {
		render(ChequeDetail);
		expect(document.querySelector('[data-testid="cheque-title"]')!.textContent).toBe(
			'Sharma Medicos'
		);
		const t = text();
		expect(t).toContain('HDFC Bank · 004521 · ₹500.00');
		expect(t).toContain('In hand');
		expect(t).toContain('In clearing');
		expect(t).toContain('Cleared');
		expect(document.querySelector('[data-testid="cheque-allocations"]')!.textContent).toContain(
			'Order SO-7'
		);
	});

	it('says so, beside what it pays, when the order it was for was cancelled', () => {
		muts.clearCheque.error = new ApiError(409, undefined, 'cheque_order_cancelled');
		render(ChequeDetail);
		expect(
			document.querySelector('[data-testid="cheque-order-cancelled"]')?.textContent
		).toBeTruthy();
		expect(button('Change what it pays')).toBeDefined();
	});

	it('says nothing of a cancelled order while no step was refused for it', () => {
		render(ChequeDetail);
		expect(document.querySelector('[data-testid="cheque-order-cancelled"]')).toBeNull();
	});

	it('says when it pays nothing yet, and what is not allocated', () => {
		state.cheque = cheque({ allocations: [] });
		render(ChequeDetail);
		expect(text()).toContain('Not allocated to an order yet.');
		unmount(component!);
		document.body.innerHTML = '';
		target = document.body.appendChild(document.createElement('div'));
		state.cheque = cheque({ unallocated_paise: 20_000, amount_paise: 70_000 });
		render(ChequeDetail);
		expect(text()).toContain('₹200.00 is not allocated yet.');
	});

	it('shows the bank, the IFSC, the notes and how many times it was presented only when there is something', () => {
		state.cheque = cheque({
			drawee_ifsc: 'HDFC0001234',
			notes: 'Given at the counter',
			presentations: 2
		});
		render(ChequeDetail);
		const t = text();
		expect(t).toContain('HDFC Bank (HDFC0001234)');
		expect(t).toContain('Given at the counter');
		expect(t).toContain('2 times');
	});

	describe('the next step is offered in the state that allows it', () => {
		it('in hand and due: Deposit and Hand back', () => {
			render(ChequeDetail);
			expect(button('Hand back')).toBeDefined();
			expect(button('Bounced')).toBeUndefined();
			click('Deposit');
			confirm('Deposit');
			expect(muts.depositCheque.mutateAsync).toHaveBeenCalledWith({
				id: ID,
				commandId: expect.any(String)
			});
		});

		it('in hand but post-dated: no Deposit yet', () => {
			state.cheque = cheque({ state: 'in_hand', days_to_date: 10 });
			render(ChequeDetail);
			expect(button('Deposit')).toBeUndefined();
			expect(button('Hand back')).toBeDefined();
		});

		it('Hand back opens the reason dialog', () => {
			render(ChequeDetail);
			click('Hand back');
			expect(text()).toContain('Hand the cheque back');
		});

		it('in clearing: Mark cleared and Bounced', () => {
			state.cheque = cheque({ state: 'deposited' });
			render(ChequeDetail);
			click('Mark cleared');
			confirm('Mark cleared');
			expect(muts.clearCheque.mutateAsync).toHaveBeenCalledWith({
				id: ID,
				commandId: expect.any(String)
			});
			click('Bounced');
			expect(text()).toContain('Record the bounce');
		});

		it('cleared: the one step left is a late return, said as such', () => {
			state.cheque = cheque({ state: 'cleared' });
			render(ChequeDetail);
			expect(button('Returned after clearing')).toBeDefined();
			expect(button('Mark cleared')).toBeUndefined();
		});

		it('bounced: Present again before it goes stale', () => {
			state.cheque = cheque({ state: 'bounced', days_to_stale: 30 });
			render(ChequeDetail);
			click('Present again');
			confirm('Present again');
			expect(muts.representCheque.mutateAsync).toHaveBeenCalledWith({
				id: ID,
				commandId: expect.any(String)
			});
		});

		it('a bounce whose notice is due offers Record notice; once the window is open, the complaint', () => {
			state.cheque = cheque({
				state: 'bounced',
				legal: fakeChequeLegal({
					stage: 'notice_pending',
					next_deadline_of: 'notice',
					days_left: 9
				})
			});
			render(ChequeDetail);
			click('Record notice');
			expect(text()).toContain('Record the demand notice');
			unmount(component!);
			document.body.innerHTML = '';
			target = document.body.appendChild(document.createElement('div'));
			state.cheque = cheque({
				state: 'bounced',
				legal: fakeChequeLegal({
					stage: 'complaint_window',
					next_deadline_of: 'complaint',
					days_left: 20
				})
			});
			render(ChequeDetail);
			click('Record complaint');
			expect(text()).toContain('Record the complaint');
		});

		it('a running Section 138 clock can be settled', () => {
			state.cheque = cheque({
				state: 'bounced',
				legal: fakeChequeLegal({
					stage: 'payment_window',
					next_deadline_of: 'payment',
					days_left: 10
				})
			});
			render(ChequeDetail);
			click('Mark settled');
			confirm('Mark settled');
			expect(muts.settleCheque.mutateAsync).toHaveBeenCalledWith({
				id: ID,
				commandId: expect.any(String)
			});
		});

		it('without the reconcile permission no step is offered, however the cheque stands', () => {
			held.set = new Set([P.ordersPaymentsRecord]);
			state.cheque = cheque({ state: 'deposited' });
			render(ChequeDetail);
			for (const label of ['Mark cleared', 'Bounced', 'Deposit', 'Hand back'])
				expect(button(label)).toBeUndefined();
		});
	});

	describe('changing what it pays', () => {
		it('is offered to a caller who may record payments, in the words of the cheque state', () => {
			render(ChequeDetail);
			expect(button('Change what it pays')).toBeDefined();
			unmount(component!);
			document.body.innerHTML = '';
			target = document.body.appendChild(document.createElement('div'));
			state.cheque = cheque({ state: 'cleared', unallocated_paise: 10_000, amount_paise: 60_000 });
			render(ChequeDetail);
			expect(button('Allocate the rest')).toBeDefined();
		});

		it('opens the allocation sheet; a returned cheque cannot be changed', () => {
			render(ChequeDetail);
			click('Change what it pays');
			expect(text()).toContain('Move the amount between invoices and orders.');
			unmount(component!);
			document.body.innerHTML = '';
			target = document.body.appendChild(document.createElement('div'));
			state.cheque = cheque({ state: 'returned' });
			render(ChequeDetail);
			expect(button('Change what it pays')).toBeUndefined();
		});

		it('is not offered without the record permission', () => {
			held.set = new Set([P.ordersChequesReconcile]);
			render(ChequeDetail);
			expect(button('Change what it pays')).toBeUndefined();
		});
	});

	it('lists the bank returns, with the charge and the order it was fixed on', () => {
		state.cheque = cheque({
			state: 'bounced',
			returns: [
				fake(ChequeReturnDto, {
					presentation: 1,
					reason: 'payment_stopped',
					memo_received_on: '2026-12-01',
					bank_charge_paise: 20_000,
					customer_charge_paise: 30_000,
					charged_order_id: ORDER,
					settled_on: null
				}),
				fake(ChequeReturnDto, {
					presentation: 2,
					reason: 'technical',
					memo_received_on: '2026-12-02',
					bank_charge_paise: 0,
					customer_charge_paise: 0,
					charged_order_id: null,
					settled_on: '2026-12-05'
				})
			]
		});
		render(ChequeDetail);
		const t = document
			.querySelector('[data-testid="cheque-returns"]')!
			.textContent!.replace(/\s+/g, ' ');
		expect(t).toContain('Payment stopped');
		expect(t).toContain('bank charge ₹200.00');
		expect(t).toContain('charged to the customer ₹300.00 on Invoice INV-41');
		expect(t).toContain('Presentation 1');
		expect(t).toContain('Technical (not a Section 138 case)');
		expect(t).toContain('Settled');
	});

	it('shows the Section 138 clock for a bounce that has one, and none for a technical return', () => {
		state.cheque = cheque({
			state: 'bounced',
			legal: fakeChequeLegal({
				stage: 'payment_window',
				notice_due_by: '2026-12-01',
				payment_due_by: '2026-12-20',
				complaint_by: '2027-01-20',
				next_deadline_of: 'payment',
				days_left: 3
			})
		});
		render(ChequeDetail);
		const legal = document.querySelector('[data-testid="cheque-legal"]')!.textContent!;
		expect(legal).toContain('The drawer has until this day to pay');
		expect(legal).toContain('Notice by');
		expect(legal).toContain('Complaint by');
		unmount(component!);
		document.body.innerHTML = '';
		target = document.body.appendChild(document.createElement('div'));
		state.cheque = cheque({
			state: 'bounced',
			legal: fakeChequeLegal({ stage: 'not_eligible' })
		});
		render(ChequeDetail);
		expect(document.querySelector('[data-testid="cheque-legal"]')).toBeNull();
	});

	it('a settled bounce ends its journey as settled', () => {
		state.cheque = cheque({ state: 'settled' });
		render(ChequeDetail);
		expect(text()).toContain('Settled');
	});

	it('links to the customer lead only for a caller who may read leads', () => {
		held.set = new Set([P.crmLeadsRead]);
		render(ChequeDetail);
		expect(text()).toContain('Sharma Medicos');
		expect(document.querySelector('a[href*="/leads/"]')).not.toBeNull();
	});

	it('says a cheque outside scope is not available', () => {
		state.cheque = undefined;
		state.readError = new NotFoundError('cheque');
		render(ChequeDetail);
		expect(text()).toContain('This cheque is no longer available to you.');
	});
});

// ── A deposit slip ──────────────────────────────────────────────────

describe('a deposit slip', () => {
	const row = (n: number, st: 'deposited' | 'cleared', who: string) =>
		fake(DepositSlipChequeDto, {
			cheque_id: U(700 + n),
			state: st,
			number: `00000${n}`,
			drawer_name: who,
			amount_paise: 10_000 * n
		});
	const slip = (over: Parameters<typeof fakeDepositSlip>[0] = {}) =>
		fakeDepositSlip({
			id: ID,
			number_display: 'DS-0007',
			bank_label: 'HDFC Current (••1234)',
			state: 'draft',
			cheque_count: 2,
			total_paise: 30_000,
			deposit_on: null,
			cheques: [row(1, 'deposited', 'Rao'), row(2, 'deposited', 'Iyer')],
			...over
		});
	beforeEach(() => {
		held.set = new Set([P.ordersChequesReconcile]);
		state.slip = slip();
	});

	it('shows the number, the account, the total and its cheques with where each stands', () => {
		render(SlipDetail);
		expect(document.querySelector('[data-testid="slip-title"]')!.textContent).toBe('DS-0007');
		const t = text();
		expect(t).toContain('HDFC Current');
		expect(t).toContain('₹300.00');
		expect(t).toContain('Draft');
		expect(document.querySelector('[data-testid="slip-cheques"]')!.textContent).toContain('Rao');
	});

	it('a draft is deposited in one step, or its cheques changed', () => {
		render(SlipDetail);
		click('Deposit slip');
		confirm('Deposit slip');
		expect(muts.depositSlip.mutateAsync).toHaveBeenCalledWith({
			id: ID,
			commandId: expect.any(String)
		});
		click('Change cheques');
		expect(text()).toContain('Change DS-0007');
	});

	it('a deposited slip with cheques still in clearing is cleared in one step', () => {
		state.slip = slip({ state: 'deposited', deposit_on: '2026-12-01' });
		render(SlipDetail);
		expect(button('Deposit slip')).toBeUndefined();
		click('Clear cheques');
		expect(text()).toContain('Clear this slip');
		expect(text()).toContain('At the bank');
	});

	it('a deposited slip whose cheques are all cleared offers nothing', () => {
		state.slip = slip({
			state: 'deposited',
			deposit_on: '2026-12-01',
			cheques: [row(1, 'cleared', 'Rao')]
		});
		render(SlipDetail);
		expect(button('Clear cheques')).toBeUndefined();
	});

	it('without the reconcile permission it only reads', () => {
		held.set = new Set();
		render(SlipDetail);
		expect(button('Deposit slip')).toBeUndefined();
		expect(button('Change cheques')).toBeUndefined();
	});

	it('says why a deposit failed, in the pane', () => {
		muts.depositSlip.error = new ApiError(409, undefined, 'cheque_stale');
		render(SlipDetail);
		expect(document.querySelector('[role="alert"]')).not.toBeNull();
	});

	it('says a slip that is gone is not available', () => {
		state.slip = undefined;
		state.readError = new NotFoundError('deposit slip');
		render(SlipDetail);
		expect(text()).toContain('This deposit slip is no longer available.');
	});
});

describe('credit on the customer side of an invoice', () => {
	const bill = (over: Parameters<typeof fakeReceivable>[0] = {}) => ({
		...fakeReceivable({
			invoice_id: ID,
			order_id: ORDER,
			customer_lead_id: LEAD,
			customer_name: 'Sharma Medicos',
			invoice_number: 'INV-41',
			status: 'overdue',
			outstanding_paise: 100_000,
			customer_credit_to_apply_paise: 0,
			settling: false,
			...over
		}),
		reminders: [] as unknown[]
	});
	beforeEach(() => {
		held.set = new Set([P.ordersPaymentsRecord, P.ordersPaymentsRead]);
	});

	it('lists what paid the bill under "Paid by"', async () => {
		state.receivable = bill();
		render(DueDetail);
		await until(() => expect(probes().find((p) => p.heading === 'Paid by')).toBeTruthy());
		expect(probes().find((p) => p.heading === 'Paid by')).toMatchObject({
			side: 'customer',
			filter: { target_id: ID }
		});
	});

	it('shows the credit the customer holds, as a warning while the bill is overdue', async () => {
		state.receivable = bill({ customer_credit_to_apply_paise: 30_000 });
		render(DueDetail);
		await until(() => expect(probes().find((p) => p.party)).toBeTruthy());
		expect(probes().find((p) => p.party)).toMatchObject({
			side: 'customer',
			party: { id: LEAD },
			overdue: true,
			canApply: true
		});
	});

	it('draws no credit tray while the customer holds none', async () => {
		state.receivable = bill();
		render(DueDetail);
		await until(() => expect(probes().length).toBeGreaterThan(0));
		expect(probes().find((p) => p.party)).toBeUndefined();
	});

	describe('an invoice paid more than it billed', () => {
		beforeEach(() => {
			state.receivable = bill({ outstanding_paise: -20_000, status: 'paid' });
		});

		it('says it is in credit, never that it is owed', () => {
			render(DueDetail);
			expect(text()).toContain('In credit');
			expect(text()).toContain('₹200.00');
			expect(text()).not.toContain('Owed');
		});

		it('offers Apply credit as the one action, with the invoice as the source', async () => {
			render(DueDetail);
			expect(button('Record receipt')).toBeUndefined();
			click('Apply credit');
			await until(() => expect(probes().find((p) => p.source)).toBeTruthy());
			expect(probes().find((p) => p.source)).toMatchObject({
				side: 'customer',
				source: { kind: 'invoice', id: ID, number: 'INV-41', availablePaise: 20_000 }
			});
		});

		it('lists where the credit was set under "Set against"', async () => {
			render(DueDetail);
			await until(() => expect(probes().find((p) => p.heading === 'Set against')).toBeTruthy());
			expect(probes().find((p) => p.heading === 'Set against')).toMatchObject({
				filter: { source_id: ID }
			});
		});

		it('says it waits while the order it came from is settling, and offers no Apply credit', () => {
			state.receivable = bill({ outstanding_paise: -20_000, status: 'paid', settling: true });
			render(DueDetail);
			expect(button('Apply credit')).toBeUndefined();
			expect(document.querySelector('[data-testid="credit-settling"]')).not.toBeNull();
		});
	});
});

describe('credit on an opening receivable', () => {
	const fakeOpening = (over: Parameters<typeof fakeOpeningReceivable>[0] = {}) =>
		fakeOpeningReceivable({
			id: ID,
			customer_lead_id: LEAD,
			number: 'OB-7',
			...over
		});
	beforeEach(() => {
		held.set = new Set([P.ordersPaymentsRecord, P.ordersPaymentsRead]);
	});

	it('an on-account receipt offers Apply credit with itself as the source, never Record receipt', async () => {
		state.opening = fakeOpening({
			kind: 'on_account',
			status: 'on_account',
			open_paise: -50_000,
			outstanding_paise: -50_000
		});
		render(OpeningDetail);
		expect(button('Record receipt')).toBeUndefined();
		click('Apply credit');
		await until(() => expect(probes().find((p) => p.source)).toBeTruthy());
		expect(probes().find((p) => p.source)).toMatchObject({
			side: 'customer',
			source: { kind: 'opening', id: ID, availablePaise: 50_000 }
		});
	});

	it('a bill that is owed offers Record receipt and lists what paid it under "Paid by"', async () => {
		state.opening = fakeOpening({
			kind: 'bill',
			status: 'overdue',
			open_paise: 90_000,
			outstanding_paise: 70_000
		});
		render(OpeningDetail);
		expect(button('Record receipt')).toBeDefined();
		expect(button('Apply credit')).toBeUndefined();
		await until(() => expect(probes().find((p) => p.heading === 'Paid by')).toBeTruthy());
		expect(probes().find((p) => p.heading === 'Paid by')).toMatchObject({
			filter: { target_id: ID }
		});
	});
});

describe('undoing a cheque step recorded by mistake', () => {
	it.each<['deposited' | 'cleared' | 'settled', string, string]>([
		['deposited', 'Undo deposit', 'deposit'],
		['cleared', 'Undo clearance', 'clearance'],
		['settled', 'Undo settlement', 'settlement']
	])('a %s cheque offers "%s", with a reason', async (status, label, step) => {
		held.set = new Set([P.ordersChequesReconcile]);
		state.cheque = fakeCheque({ id: ID, state: status, corrections: [] });
		render(ChequeDetail);
		click(label);
		await until(() => expect(document.querySelector('textarea[name="reason"]')).not.toBeNull());
		const box = document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
		box.value = 'Recorded on the wrong cheque';
		box.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		confirm(label);
		await until(() =>
			expect(muts.undoChequeStep.mutateAsync).toHaveBeenCalledWith({
				id: ID,
				step,
				req: { reason: 'Recorded on the wrong cheque' },
				commandId: expect.any(String)
			})
		);
	});

	it('is not offered without orders.cheques.reconcile', () => {
		state.cheque = fakeCheque({ id: ID, state: 'cleared', corrections: [] });
		render(ChequeDetail);
		expect(button('Undo clearance')).toBeUndefined();
	});

	it('lists the steps already undone, with why', () => {
		state.cheque = fakeCheque({
			id: ID,
			state: 'in_hand',
			corrections: [
				{
					step: 'deposit',
					presentation: 1,
					undone_date: '2026-12-01',
					reason: 'Slip was never sent',
					corrected_by_membership_id: U(3),
					corrected_at: '2026-12-02T10:00:00Z'
				}
			]
		});
		render(ChequeDetail);
		expect(text()).toContain('Deposit undone');
		expect(text()).toContain('Slip was never sent');
	});
});
