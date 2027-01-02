/**
 * The Payments app: one section nav, the list of the open section (Due, a cheque list, the deposit slips) and the
 * record beside it. Each section asks Go for its own list, a record opens through a real link, and what a caller is
 * offered (log a cheque, make a slip) follows their permissions.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const held = vi.hoisted(() => ({ set: new Set<string>(), goto: undefined as unknown as Mock }));
vi.mock('#lib/features/saved-views/index.ts', async () => ({
	SavedViewsMenu: (await import('../../stubs/SavedViewsStub.svelte')).default
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/payments/due')) };
});
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('$app/navigation', async (importOriginal) => {
	held.goto = vi.fn(() => Promise.resolve());
	return { ...(await importOriginal<Record<string, unknown>>()), goto: held.goto };
});
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => held.set.has(x)),
		can: (x: string) => held.set.has(x),
		principal: { membershipId: 'me' },
		// the section nav reads the grants as capabilities (its views for a reader, the Import inbox for an importer)
		get capabilities() {
			return { effective_permissions: [...held.set], is_super_user: false };
		},
		inTenantContext: false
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
	CREDIT_STATE_LABEL: {},
	customerAccountQuery: () => ({ data: undefined }),
	loadCreditNoteReversal: () => import('../../stubs/PropsJson.svelte'),
	customerAccountsList: (await import('./queries-double.ts')).queriesDouble.customerAccountsList,
	setCustomerAccountMutation: () => ({ reset: () => {}, mutateAsync: async () => {} })
}));
vi.mock('#lib/features/credit/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	receiptsList: (await import('./queries-double.ts')).queriesDouble.receiptsList
}));
vi.mock('#lib/features/company-settings/index.ts', () => ({
	bankAccountsQuery: () => ({ data: [], isSuccess: true })
}));
vi.mock('#lib/features/users/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	nameMemberFilters: () => {}
}));
vi.mock('#lib/features/leads/index.ts', () => ({
	createLeadPicker: () => ({
		options: [],
		setQuery: () => {},
		loading: false,
		emptyState: undefined,
		failed: false
	})
}));
vi.mock('#lib/components/form/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	DatePicker: (await import('../../stubs/DatePickerStub.svelte')).default,
	Combobox: (await import('../../stubs/ComboboxStub.svelte')).default
}));

import { page } from '$app/state';

import { P } from '#lib/features/auth/permissions.ts';
import PaymentsApp from '#lib/features/payments/components/PaymentsApp.svelte';
import type { PaymentView } from '#lib/features/payments/schemas.ts';
import { resetMutations, resetState, state } from './queries-double.ts';
import {
	fakeCheque,
	fakeDepositSlip,
	fakeOpeningReceivable,
	fakeReceiptRow,
	fakeReceivable
} from '../../../support/fake/vitest.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const INVOICE = U(11);
const CHEQUE = U(12);
const SLIP = U(13);
const LEAD = U(14);

const setUrl = (path: string) => {
	(page as unknown as { url: URL }).url = new URL(`http://localhost${path}`);
};
const setState = (s: App.PageState) => {
	(page as unknown as { state: App.PageState }).state = s;
};

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	resetState();
	resetMutations();
	held.set = new Set();
	setUrl('/payments/due');
	setState({});
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
const open = (view: PaymentView, id?: string, opening?: boolean) => {
	component = mount(PaymentsApp, { target, props: { view, id, opening, memberField } });
	flushSync();
};
const text = () => document.body.textContent?.replace(/\s+/g, ' ') ?? '';
const link = (listId: string) =>
	target.querySelector<HTMLAnchorElement>(`[data-testid="${listId}"] a`)!;
const button = (label: string) =>
	[...document.querySelectorAll<HTMLElement>('button')].find(
		(b) => b.textContent?.replace(/\s+/g, ' ').trim() === label
	);
const lastAsked = (list: string) => state.asked.filter((a) => a.list === list).at(-1);

const { default: memberField } = await import('../../stubs/MemberFieldStub.svelte');

describe('the section nav', () => {
	it('offers Due, Customers, Receipts, every cheque list and the deposit slips, each as a link of its own', () => {
		held.set = new Set(['orders.payments.read']);
		open('due');
		const hrefs = [
			...target.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Payments views"] a')
		].map((a) => a.getAttribute('href'));
		expect(hrefs).toEqual([
			'/payments/due',
			'/payments/customers',
			'/payments/receipts',
			'/payments/to-deposit',
			'/payments/post-dated',
			'/payments/stale',
			'/payments/in-clearing',
			'/payments/bounced',
			'/payments/settled',
			'/payments/cleared',
			'/payments/returned',
			'/payments/slips'
		]);
	});

	it('ends with the Import inbox for a caller who may import customer accounts', () => {
		held.set = new Set(['orders.payments.read', 'orders.customers.import']);
		open('due');
		const links = [
			...target.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Payments views"] a')
		];
		expect(links.at(-1)?.getAttribute('href')).toBe('/payments/import-inbox');
	});

	it('names the open section in the page title', () => {
		open('bounced');
		expect(document.title).toBe('Bounced · Payments · LeadKart');
	});
});

describe('Due', () => {
	beforeEach(() => {
		state.rows.receivables = [
			fakeReceivable({
				invoice_id: INVOICE,
				customer_name: 'Sharma Medicos',
				invoice_number: 'INV-41',
				status: 'overdue',
				days_past_due: 5,
				outstanding_paise: 75_800
			})
		];
	});

	it('reads only the receivables, and a row says who owes what and how late, as a link to the invoice', () => {
		open('due');
		expect(lastAsked('receivables')!.enabled).toBe(true);
		expect(lastAsked('cheques')!.enabled).toBe(false);
		const row = link('due-list');
		expect(row.getAttribute('href')).toBe(`/payments/due/${INVOICE}`);
		expect(row.textContent).toContain('Sharma Medicos');
		expect(row.textContent).toContain('INV-41');
		expect(row.textContent).toContain('5 days late');
		expect(row.textContent).toContain('₹758.00');
		expect(row.textContent).toContain('Overdue');
	});

	it('the open invoice is the current row, and its record opens beside the list', () => {
		state.receivable = {
			...fakeReceivable({ invoice_id: INVOICE, customer_name: 'Sharma Medicos' }),
			reminders: []
		};
		open('due', INVOICE);
		expect(link('due-list').getAttribute('aria-current')).toBe('true');
		expect(document.querySelector('[data-testid="due-detail"]')).not.toBeNull();
	});

	it('an opening receivable (owed before LeadKart) opens its own record, never the invoice one', () => {
		const OPENING = U(15);
		state.rows.receivables = [
			fakeReceivable({
				document_kind: 'opening',
				opening_receivable_id: OPENING,
				customer_name: 'Gupta Pharma'
			})
		];
		open('due');
		expect(link('due-list').getAttribute('href')).toBe(`/payments/due/opening/${OPENING}`);
		unmount(component!);
		state.opening = fakeOpeningReceivable({ id: OPENING, customer_name: 'Gupta Pharma' });
		open('due', OPENING, true);
		expect(link('due-list').getAttribute('aria-current')).toBe('true');
		expect(document.querySelector('[data-testid="opening-detail"]')).not.toBeNull();
		expect(document.querySelector('[data-testid="due-detail"]')).toBeNull();
	});

	it('asks Go for a known status and the customer a lead link names; anything else is dropped', () => {
		setUrl(`/payments/due?status=overdue&bucket=7-9&customer_lead_id=${LEAD}`);
		open('due');
		expect(lastAsked('receivables')!.params).toMatchObject({
			status: 'overdue',
			bucket: undefined,
			customer_lead_id: LEAD
		});
	});

	it('a customer link that is not an id is ignored', () => {
		setUrl('/payments/due?customer_lead_id=nope');
		open('due');
		expect(lastAsked('receivables')!.params).toMatchObject({ customer_lead_id: undefined });
	});

	it('says nothing is owed, and says "no invoice matches" when a filter is why the list is empty', () => {
		state.rows.receivables = [];
		open('due');
		expect(text()).toContain('Nothing is owed');
		unmount(component!);
		setUrl('/payments/due?status=overdue');
		open('due');
		expect(text()).toContain('No invoice matches');
	});

	it('with nothing open it says what will open here', () => {
		open('due');
		expect(text()).toContain('Pick an invoice');
	});

	it('Record cheque is offered to a caller who may record payments, and opens the sheet', () => {
		open('due');
		expect(button('Record cheque')).toBeUndefined();
		unmount(component!);
		held.set = new Set([P.ordersPaymentsRecord]);
		open('due');
		button('Record cheque')!.click();
		flushSync();
		expect(text()).toContain('Log a cheque');
	});
});

describe('the cheque lists', () => {
	beforeEach(() => {
		state.rows.cheques = [
			fakeCheque({
				id: CHEQUE,
				drawer_name: 'Gupta Pharma',
				drawee_bank: 'SBI',
				number: '000321',
				state: 'bounced',
				amount_paise: 50_000
			})
		];
	});

	it('reads only the cheques, in Go view of that section', () => {
		open('bounced');
		expect(lastAsked('cheques')).toMatchObject({ params: { view: 'bounced' }, enabled: true });
		expect(lastAsked('receivables')!.enabled).toBe(false);
		const row = link('cheques-list');
		expect(row.getAttribute('href')).toBe(`/payments/bounced/${CHEQUE}`);
		expect(row.textContent).toContain('Gupta Pharma');
		expect(row.textContent).toContain('SBI · 000321');
		expect(row.textContent).toContain('Bounced');
	});

	it('a hyphenated section is Go underscored view', () => {
		open('to-deposit');
		expect(lastAsked('cheques')!.params).toMatchObject({ view: 'to_deposit' });
	});

	it('opens the cheque beside the list', () => {
		state.cheque = fakeCheque({ id: CHEQUE, drawer_name: 'Gupta Pharma', state: 'bounced' });
		open('bounced', CHEQUE);
		expect(document.querySelector('[data-testid="cheque-detail"]')).not.toBeNull();
	});

	it('an empty section points to how a cheque is logged; a narrowed one says no cheque matches', () => {
		state.rows.cheques = [];
		open('cleared');
		expect(text()).toContain('No cheques here');
		unmount(component!);
		setUrl(`/payments/cleared?customer_lead_id=${LEAD}`);
		open('cleared');
		expect(text()).toContain('No cheque matches');
	});

	it('with nothing open it says what will open here', () => {
		open('bounced');
		expect(text()).toContain('Pick a cheque');
	});
});

describe('the receipts', () => {
	const RECEIPT = U(15);
	beforeEach(() => {
		state.rows.receipts = [
			fakeReceiptRow({
				id: RECEIPT,
				number: 'RCT-1001',
				customer_name: 'Gupta Pharma',
				amount_paise: 50_000,
				cancelled_at: undefined,
				earmark: 'none',
				on_account_paise: 50_000
			})
		];
	});

	it('reads only the receipts, newest first, and a row is a link to the receipt', () => {
		open('receipts');
		expect(lastAsked('receipts')).toMatchObject({ params: { sort: 'date:desc' }, enabled: true });
		expect(lastAsked('receivables')!.enabled).toBe(false);
		const row = link('receipts-list');
		expect(row.getAttribute('href')).toBe(`/payments/receipts/${RECEIPT}`);
		expect(row.textContent).toContain('RCT-1001');
		expect(row.textContent).toContain('Gupta Pharma');
	});

	it('asks Go for the filters in the address, and for the customer a link names', () => {
		setUrl(
			`/payments/receipts?status=cancelled&status=applied&method=upi&received_from=2026-12-01&customer_lead_id=${LEAD}&sort=amount:desc`
		);
		open('receipts');
		expect(lastAsked('receipts')!.params).toMatchObject({
			sort: 'amount:desc',
			status: ['cancelled', 'applied'],
			method: ['upi'],
			received_from: '2026-12-01',
			customer_lead_id: LEAD
		});
	});

	it('strikes a cancelled receipt through and keeps its number', () => {
		state.rows.receipts = [
			fakeReceiptRow({ id: RECEIPT, number: 'RCT-1002', cancelled_at: '2026-12-01T10:00:00Z' })
		];
		open('receipts');
		expect(link('receipts-list').querySelector('s')?.textContent).toContain('RCT-1002');
		expect(link('receipts-list').textContent).toContain('Cancelled');
	});

	it('offers Clear filters only when the person set a filter, never for a customer link', () => {
		state.rows.receipts = [];
		setUrl(`/payments/receipts?customer_lead_id=${LEAD}`);
		open('receipts');
		expect(text()).toContain('No receipt here');
		expect(button('Clear filters')).toBeUndefined();
		unmount(component!);
		setUrl('/payments/receipts?status=cancelled');
		open('receipts');
		expect(text()).toContain('No receipt matches');
		expect(button('Clear filters')).toBeDefined();
	});

	it('with nothing open it says what will open here', () => {
		open('receipts');
		expect(text()).toContain('Pick a receipt');
	});

	it('Record receipt is offered to a caller who may record payments', () => {
		open('receipts');
		expect(button('Record receipt')).toBeUndefined();
		unmount(component!);
		held.set = new Set([P.ordersPaymentsRecord]);
		open('receipts');
		expect(button('Record receipt')).toBeDefined();
	});
});

describe('the deposit slips', () => {
	beforeEach(() => {
		state.rows.slips = [
			fakeDepositSlip({
				id: SLIP,
				number_display: 'DS-0007',
				bank_label: 'HDFC Current',
				state: 'draft',
				cheque_count: 1,
				total_paise: 20_000,
				deposit_on: null
			})
		];
	});

	it('are read and made only by a caller who reconciles cheques', () => {
		held.set = new Set([P.ordersChequesReconcile]);
		open('slips');
		expect(lastAsked('slips')!.enabled).toBe(true);
		const row = link('slips-list');
		expect(row.getAttribute('href')).toBe(`/payments/slips/${SLIP}`);
		expect(row.textContent).toContain('DS-0007');
		expect(row.textContent).toContain('1 cheque');
		expect(row.textContent).toContain('Draft');
		button('Make slip')!.click();
		flushSync();
		expect(text()).toContain('Make a deposit slip');
	});

	it('a caller who may not reconcile is told who slips are for, and is offered no slip', () => {
		state.rows.slips = [];
		open('slips');
		expect(lastAsked('slips')!.enabled).toBe(false);
		expect(text()).toContain('Deposit slips are for accounts');
		expect(button('Make slip')).toBeUndefined();
	});

	it('offer the saved views of Go slips list', () => {
		held.set = new Set([P.ordersChequesReconcile]);
		open('slips');
		expect(document.querySelector('[data-testid="saved-views-stub"]')?.textContent).toBe(
			'orders.deposit_slips'
		);
	});

	it('an empty list for accounts invites the first slip', () => {
		held.set = new Set([P.ordersChequesReconcile]);
		state.rows.slips = [];
		open('slips');
		expect(text()).toContain('No deposit slip yet');
	});

	it('opens a slip beside the list', () => {
		held.set = new Set([P.ordersChequesReconcile]);
		state.slip = fakeDepositSlip({ id: SLIP, number_display: 'DS-0007' });
		open('slips', SLIP);
		expect(document.querySelector('[data-testid="slip-detail"]')).not.toBeNull();
	});

	it('with nothing open it says what will open here', () => {
		held.set = new Set([P.ordersChequesReconcile]);
		open('slips');
		expect(text()).toContain('Pick a slip');
	});
});

describe('the hand-off from "record a payment" or "Pay by cheque"', () => {
	const handoff = { customer_lead_id: LEAD, customer_name: 'Sharma Medicos', amount_paise: 25_000 };

	it('opens the Log a cheque sheet for that customer and amount, for a caller who may record', () => {
		held.set = new Set([P.ordersPaymentsRecord]);
		setState({ chequeHandoff: handoff });
		open('due');
		expect(text()).toContain('Log a cheque');
		expect((document.querySelector('input[name="amount_rupees"]') as HTMLInputElement).value).toBe(
			'250'
		);
	});

	it('is ignored for a caller who may not record cheques', () => {
		setState({ chequeHandoff: handoff });
		open('due');
		expect(text()).not.toContain('Log a cheque');
	});

	it('is ignored when its customer is not a real id', () => {
		held.set = new Set([P.ordersPaymentsRecord]);
		setState({ chequeHandoff: { ...handoff, customer_lead_id: 'nope' } });
		open('due');
		expect(text()).not.toContain('Log a cheque');
	});

	it('closing the sheet takes the hand-off off the page, on the same address', async () => {
		held.set = new Set([P.ordersPaymentsRecord]);
		setUrl('/payments/due?status=overdue');
		setState({ chequeHandoff: handoff, keep: 'me' } as App.PageState);
		open('due');
		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		flushSync();
		await vi.waitFor(() => expect(held.goto).toHaveBeenCalledTimes(1));
		expect(held.goto).toHaveBeenCalledWith('/payments/due?status=overdue', {
			replace: true,
			shallow: true,
			state: { keep: 'me' }
		});
	});
});
