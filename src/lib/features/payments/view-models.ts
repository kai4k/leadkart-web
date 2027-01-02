/**
 * Pure view-model helpers for the Payments app: DTO in, render-ready shape out. No fetch, no DOM, no stores. Money is
 * integer paise everywhere except the form fields, which a person types in rupees.
 *
 * The colour rule: red means overdue (or a legal deadline five days away or past) and nothing else. A count is neutral,
 * "due soon" is amber.
 */
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { OPENING_WORDS } from '#lib/components/feedback/opening-words.ts';
import type { DescriptionItem } from '#lib/components/ui/index.ts';
import { fromDateOnly, toDateOnly } from '#lib/utils/date-only.ts';
import type { RowContact } from '#lib/utils/contact-links.ts';
import { formatDate, formatMoney } from '#lib/utils/format.ts';
import { billSlabFromText } from '#lib/utils/gst-slabs.ts';
import { rupeesToPaise } from '#lib/utils/money.ts';
import { balanceText } from '#lib/utils/balance-text.ts';
import type {
	CustomerAccountRow,
	ListCustomerAccountsParams
} from '#lib/features/orders/schemas.ts';
import { INDIAN_MOBILE, checkGstin, tidyIdentifier, tidyPhone } from '#lib/utils/indian-formats.ts';
import type {
	ChequeUrlFilters,
	CustomerUrlFilters,
	DueUrlFilters,
	SlipUrlFilters
} from './filter-fields.ts';
import { documentNumber, serverSearchText } from '#lib/utils/search-text.ts';
import { paymentMethodLabel } from '#lib/utils/payment-method.ts';
import type { ReceiptRow, ReceiptsParams } from '#lib/features/credit/schemas.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import type {
	ChequeDto,
	ChequeLegal,
	ChequeListView,
	ChequeState,
	DepositSlipChequeDto,
	DepositSlipDto,
	ListChequesParams,
	ListDepositSlipsParams,
	ListReceivablesParams,
	OpeningReceivable,
	OrderOfCustomer,
	PaymentView,
	ReceivableDto,
	ReceivableStatus,
	ReturnReason,
	OpeningReturnBody,
	OpeningReturnForm
} from './schemas';

/** Go's customer search starts at three characters. */
const CUSTOMER_SEARCH_MIN = 3;

// ── The lists ───────────────────────────────────────────────────────

/** The path name of a cheque list is Go's `view` with hyphens. */
const chequeListView = (view: PaymentView): ChequeListView | undefined =>
	isChequeView(view) ? (view.replace('-', '_') as ChequeListView) : undefined;

/** The cheque lists are every section but Due (receivables), Customers (credit accounts), Receipts and the deposit slips. */
export const isChequeView = (view: PaymentView): boolean =>
	view !== 'due' && view !== 'customers' && view !== 'receipts' && view !== 'slips';

/** A customer link from a lead (`?customer_lead_id=`): only a real id reaches Go. */
export const customerLink = (raw: string | null): string | undefined =>
	raw && isUuid(raw) ? raw : undefined;

const customerSearch = (raw: string): string | undefined =>
	serverSearchText(raw, CUSTOMER_SEARCH_MIN);

const AGEING_BUCKETS = ['not_due', '1-30', '31-60', '61-90', '90+'] as const;

const OPENING_GAPS = Object.keys(OPENING_WORDS) as Array<keyof typeof OPENING_WORDS>;

const paise = (value: string | undefined) => (value ? Number(value) : undefined);
const flag = (value: string | undefined) => (value === undefined ? undefined : value === 'true');
const owned = (page: OwnerTeam | undefined) => ({
	owner: page?.owner?.length ? page.owner : undefined,
	team: page?.team || undefined
});
type OwnerTeam = { owner?: string[]; team?: string };

export const receivableListParams = (
	filters: DueUrlFilters,
	customerLeadId: string | undefined,
	search: string,
	page?: OwnerTeam,
	sort?: string
): ListReceivablesParams => {
	const number = documentNumber(search);
	return {
		status: (['not_due', 'due_soon', 'due_today', 'overdue'] as const).find(
			(s) => s === filters.status
		),
		bucket: AGEING_BUCKETS.find((b) => b === filters.bucket),
		missing: OPENING_GAPS.find((g) => g === filters.missing),
		customer_lead_id: customerLeadId,
		customer: number ? undefined : customerSearch(search),
		number,
		issued_from: filters.issued_from,
		issued_to: filters.issued_to,
		outstanding_min: paise(filters.outstanding_min),
		outstanding_max: paise(filters.outstanding_max),
		cheque_in_hand: flag(filters.cheque_in_hand),
		...owned(page),
		sort: sort as ListReceivablesParams['sort']
	};
};

export const chequeListParams = (
	view: PaymentView,
	customerLeadId: string | undefined,
	search: string,
	filters: ChequeUrlFilters = {},
	page?: { bank?: string },
	sort?: string
): ListChequesParams => {
	// a cheque's number is up to six digits; anything else is the customer's name
	const number = /^\d{1,6}$/.test(search.trim()) ? search.trim() : undefined;
	return {
		view: chequeListView(view),
		customer_lead_id: customerLeadId,
		customer: number ? undefined : customerSearch(search),
		number,
		cheque_from: filters.cheque_from,
		cheque_to: filters.cheque_to,
		amount_min: paise(filters.amount_min),
		amount_max: paise(filters.amount_max),
		bank: page?.bank?.trim() || undefined,
		sort: sort as ListChequesParams['sort']
	};
};

export const depositSlipParams = (
	filters: SlipUrlFilters,
	search: string,
	sort?: string
): ListDepositSlipsParams => ({
	bank_account: filters.bank_account?.length ? filters.bank_account : undefined,
	state: filters.state?.filter(
		(s) => s === 'draft' || s === 'deposited'
	) as ListDepositSlipsParams['state'],
	date_from: filters.date_from,
	date_to: filters.date_to,
	number: search.trim().slice(0, 20) || undefined,
	sort: sort as ListDepositSlipsParams['sort']
});

/** The customer search takes one of a name, a mobile number or a whole GSTIN, told apart by their shapes. */
const customerText = (search: string) => {
	const phone = tidyPhone(search);
	if (INDIAN_MOBILE.test(phone)) return { phone };
	const gstin = tidyIdentifier(search);
	if (!checkGstin(gstin)) return { gstin };
	return { customer: customerSearch(search) };
};

export const customerAccountParams = (
	filters: CustomerUrlFilters,
	search: string,
	page?: OwnerTeam,
	sort?: string
): ListCustomerAccountsParams => ({
	hold: (['auto', 'on', 'off'] as const).find((h) => h === filters.hold),
	over_limit: flag(filters.over_limit),
	has_overdue: flag(filters.has_overdue),
	...owned(page),
	...customerText(search),
	sort: sort as ListCustomerAccountsParams['sort']
});

// ── Receivables ─────────────────────────────────────────────────────

export interface StatusVm {
	label: string;
	variant: BadgeVariant;
}

/**
 * The one place a due status becomes a pill: only `overdue` is red, `due_soon` and `due_today` are amber, a paid or
 * not-yet-due invoice is quiet.
 */
const DUE_STATUSES: Record<ReceivableStatus, StatusVm> = {
	overdue: { label: 'Overdue', variant: 'danger' },
	due_today: { label: 'Due today', variant: 'warning' },
	due_soon: { label: 'Due soon', variant: 'warning' },
	paid: { label: 'Paid', variant: 'success' },
	not_due: { label: 'Not due', variant: 'neutral' }
};
export const dueStatusView = (status: ReceivableStatus): StatusVm => DUE_STATUSES[status];

/**
 * An opening receivable's pill: a bill's due status; an on-account receipt (lane OA, BFF 5aa) is "On account", quiet: a
 * credit is never due and never paid.
 */
export const openingStatusView = (status: OpeningReceivable['status']): StatusVm => {
	if (status === 'cancelled') return { label: 'Cancelled', variant: 'neutral' };
	return status === 'on_account'
		? { label: 'On account', variant: 'neutral' }
		: dueStatusView(status);
};

/** "12 days late", "due in 3 days", "due today": the line under a due pill. */
export function dueDistance(
	r: Pick<ReceivableDto, 'days_past_due' | 'due_on'> & {
		status: ReceivableDto['status'] | 'on_account' | 'cancelled';
	}
): string {
	if (r.status === 'overdue') {
		return r.days_past_due === 1 ? '1 day late' : `${r.days_past_due} days late`;
	}
	if (r.status === 'due_today') return 'due today';
	return `due ${formatDate(r.due_on)}`;
}

const OPENING_KIND: Readonly<Record<OpeningReceivable['kind'], string>> = {
	bill: 'Open bill from the old books',
	difference: 'Ledger difference from the old books',
	// a receipt the old books never set against a bill (lane OA): a credit on the account
	on_account: 'On-account receipt'
};

/**
 * The facts of an opening receivable (owed before LeadKart). A field the import left out (the bill amount, the
 * customer's mobile) stays in the list with no value, drawn as missing; a negative opening is a credit the customer
 * holds, so nothing is owed. An on-account receipt has no bill amount and no terms: they are not shown.
 */
export function openingFacts(r: OpeningReceivable): DescriptionItem[] {
	const money = (paise: number) => (paise ? formatMoney(paise) : null);
	const bill = r.kind !== 'on_account';
	return [
		{ label: 'What it is', value: OPENING_KIND[r.kind] },
		{
			label: 'Owed',
			value: r.outstanding_paise > 0 ? formatMoney(r.outstanding_paise) : 'Nothing'
		},
		{
			label: 'Opening',
			value:
				r.open_paise < 0 ? `Credit of ${formatMoney(-r.open_paise)}` : formatMoney(r.open_paise)
		},
		...(bill
			? [
					{
						label: 'Bill amount',
						value: r.bill_amount_paise === null ? null : formatMoney(r.bill_amount_paise)
					}
				]
			: []),
		{ label: 'Credit applied', value: money(r.applied_in_paise) },
		{ label: 'Applied to bills', value: money(r.applied_out_paise) },
		...(bill ? [{ label: 'Terms', value: `${r.terms_days} days` }] : []),
		{ label: 'Mobile', value: r.customer_phone_e164 ?? null }
	];
}

/** One row of any list of the app (an invoice, a cheque, a deposit slip): the same six things. */
export interface PaymentRowVm {
	id: string;
	title: string;
	sub: string;
	meta: string;
	amount_paise: number;
	status: StatusVm;
	/** a cancelled record: kept in its list with its number, its money no longer counted (struck through) */
	struck?: boolean;
	/** call and WhatsApp the customer (the invoice's payment reminder is the chat's text); none without a number */
	contact?: RowContact;
}

export const dueRow = (r: ReceivableDto): PaymentRowVm => ({
	// Go keys a row by its document: the invoice, or an opening receivable (5q, Task 9)
	id: r.document_id,
	title: r.customer_name || 'Customer',
	// an overdue bill of a customer who holds credit says so: the credit would settle it
	sub:
		r.status === 'overdue' && r.customer_credit_to_apply_paise > 0
			? `${r.invoice_number} · ${formatMoney(r.customer_credit_to_apply_paise)} credit not applied`
			: r.invoice_number,
	meta: dueDistance(r),
	amount_paise: r.outstanding_paise,
	status: dueStatusView(r.status),
	...(r.customer_phone_e164
		? {
				contact: {
					phone: r.customer_phone_e164,
					name: r.customer_name || 'Customer',
					text: paymentReminderText(r)
				}
			}
		: {})
});

/**
 * A customer's standing in one word: red only for what is overdue (the colour rule above), amber for a hold the company
 * put on their next order, quiet for what is merely owed or settled.
 */
export const customerStanding = (
	r: Pick<CustomerAccountRow, 'overdue_paise' | 'outstanding_paise' | 'hold'>
): StatusVm =>
	r.overdue_paise > 0
		? { label: 'Overdue', variant: 'danger' }
		: r.hold === 'on'
			? { label: 'On hold', variant: 'warning' }
			: r.outstanding_paise > 0
				? { label: 'Owes', variant: 'info' }
				: r.outstanding_paise < 0
					? { label: 'In credit', variant: 'neutral' }
					: { label: 'Nothing owed', variant: 'neutral' };

/** One customer of the Customers list: what they owe, how late, and the terms they buy on. */
export const customerRow = (r: CustomerAccountRow): PaymentRowVm => ({
	id: r.customer_lead_id,
	title: r.customer_name || 'Customer',
	sub:
		r.overdue_paise > 0
			? `${formatMoney(r.overdue_paise)} overdue${r.oldest_due_on ? ` since ${formatDate(r.oldest_due_on)}` : ''}`
			: r.outstanding_paise > 0
				? r.oldest_due_on
					? `Next due ${formatDate(r.oldest_due_on)}`
					: 'Owes, nothing due yet'
				: r.outstanding_paise < 0
					? balanceText(r.outstanding_paise)
					: 'Nothing owed',
	meta: `${r.effective_terms_days}-day terms`,
	// what is owed; a customer in credit owes nothing, and the line above says what they hold
	amount_paise: Math.max(0, r.outstanding_paise),
	status: customerStanding(r)
});

/** "₹4,000 promised by cheque", or '' when no cheque is waiting on the invoice. */
export const inChequesNote = (r: Pick<ReceivableDto, 'in_cheques_paise'>): string =>
	r.in_cheques_paise > 0 ? `${formatMoney(r.in_cheques_paise)} promised by cheque` : '';

type ReminderFacts = Pick<
	ReceivableDto,
	'customer_name' | 'invoice_number' | 'outstanding_paise' | 'due_on' | 'status'
>;

/** The payment reminder a WhatsApp chat opens with: which invoice, how much, and when it was or is due. */
export function paymentReminderText(r: ReminderFacts): string {
	const when = r.status === 'overdue' ? 'was due on' : 'is due on';
	return (
		`Hello ${r.customer_name}, a gentle reminder: invoice ${r.invoice_number} ` +
		`for ${formatMoney(r.outstanding_paise)} ${when} ${formatDate(r.due_on)}. Please let us know when we can expect the payment.`
	);
}

// ── Cheques ─────────────────────────────────────────────────────────

const CHEQUE_STATES: Record<ChequeState, StatusVm> = {
	in_hand: { label: 'In hand', variant: 'neutral' },
	deposited: { label: 'In clearing', variant: 'info' },
	cleared: { label: 'Cleared', variant: 'success' },
	bounced: { label: 'Bounced', variant: 'danger' },
	returned: { label: 'Handed back', variant: 'neutral' },
	settled: { label: 'Settled', variant: 'success' }
};
export const chequeStateView = (state: ChequeState): StatusVm => CHEQUE_STATES[state];

/** The section of the app a cheque in this state is listed in: where a link to the cheque lands. */
const CHEQUE_SECTIONS: Record<ChequeState, PaymentView> = {
	in_hand: 'to-deposit',
	deposited: 'in-clearing',
	cleared: 'cleared',
	bounced: 'bounced',
	returned: 'returned',
	settled: 'settled'
};
export const chequeSection = (state: ChequeState): PaymentView => CHEQUE_SECTIONS[state];

/** Days from the cheque date, or to going stale, as a line: "dated in 12 days", "stale in 9 days", "stale". */
export function chequeTiming(c: ChequeDto): string {
	if (c.state === 'cleared' || c.state === 'returned' || c.state === 'settled') return '';
	if (c.days_to_stale < 0) return 'stale';
	if (c.state === 'in_hand' && c.days_to_date > 0) {
		return `dated in ${c.days_to_date} ${c.days_to_date === 1 ? 'day' : 'days'}`;
	}
	if (c.state === 'in_hand' && c.days_to_stale <= 14) {
		return `stale in ${c.days_to_stale} ${c.days_to_stale === 1 ? 'day' : 'days'}`;
	}
	return '';
}

export const chequeRow = (c: ChequeDto): PaymentRowVm => ({
	id: c.id,
	title: c.drawer_name,
	sub: `${c.drawee_bank} · ${c.number}`,
	meta: [formatDate(c.cheque_date), chequeTiming(c)].filter(Boolean).join(' · '),
	amount_paise: c.amount_paise,
	status: chequeStateView(c.state)
});

// ── Deposit slips ───────────────────────────────────────────────────

export const slipStateView = (state: DepositSlipDto['state']): StatusVm =>
	state === 'deposited'
		? { label: 'At the bank', variant: 'info' }
		: { label: 'Draft', variant: 'neutral' };

export const slipRow = (s: DepositSlipDto): PaymentRowVm => ({
	id: s.id,
	title: s.number_display,
	sub: s.bank_label,
	meta: `${s.cheque_count} ${s.cheque_count === 1 ? 'cheque' : 'cheques'}${
		s.deposit_on ? ` · ${formatDate(s.deposit_on)}` : ''
	}`,
	amount_paise: s.total_paise,
	status: slipStateView(s.state)
});

/** One cheque the slip picker offers, whether it comes from the to-deposit list or is already on the slip. */
export interface SlipPickerRow {
	id: string;
	number: string;
	drawer_name: string;
	drawee_bank: string;
	cheque_date: string;
	amount_paise: number;
}

/**
 * The cheques a slip can carry: the slip's own (when it is being edited) first, then the ones in hand and due that are
 * not already on it. A cheque past its three months is never offered (Go would refuse the whole slip).
 */
export function slipPickerRows(
	offered: ReadonlyArray<ChequeDto>,
	current: ReadonlyArray<DepositSlipChequeDto> = []
): SlipPickerRow[] {
	const own: SlipPickerRow[] = current.map((c) => ({ ...c, id: c.cheque_id }));
	const ids = new Set(own.map((c) => c.id));
	return [...own, ...offered.filter((c) => c.days_to_stale >= 0 && !ids.has(c.id))];
}

// ── Allocating a cheque to what the customer owes ───────────────────

/** One thing a cheque can pay: an invoice's order, or an order's token. */
export interface AllocationTarget {
	order_id: string;
	label: string;
	owed_paise: number;
	kind: 'invoice' | 'token';
}

/**
 * What the customer's cheques in hand or in clearing already promise each order (a cleared one is a payment, a bounced
 * or handed-back one promises nothing): the part of an order another cheque already covers is not asked of this one.
 */
export function promisedByOrder(
	cheques: ReadonlyArray<Pick<ChequeDto, 'state' | 'allocations'>>
): Record<string, number> {
	const promised: Record<string, number> = {};
	for (const c of cheques) {
		if (c.state !== 'in_hand' && c.state !== 'deposited') continue;
		for (const a of c.allocations)
			promised[a.order_id] = (promised[a.order_id] ?? 0) + a.amount_paise;
	}
	return promised;
}

/**
 * The invoices a customer owes, oldest due date first (Go's order), then the orders waiting for their token. `first`
 * names the order the cheque is for (its invoice is offered first); `promised` is what other cheques already cover of
 * a token order (an invoice carries its own `in_cheques_paise`).
 */
export function allocationTargets(
	dues: ReadonlyArray<
		Pick<ReceivableDto, 'order_id' | 'invoice_number' | 'outstanding_paise' | 'in_cheques_paise'>
	>,
	tokenOrders: ReadonlyArray<Pick<OrderOfCustomer, 'id' | 'number_display' | 'grand_total_paise'>>,
	{ first, promised = {} }: { first?: string; promised?: Record<string, number> } = {}
): AllocationTarget[] {
	const targets: AllocationTarget[] = [
		// a cheque pays orders only (`ChequeAllocationDto.order_id`): an opening receivable names none and is not offered
		...dues
			.flatMap(({ order_id, ...d }) =>
				order_id
					? [
							{
								order_id,
								label: `Invoice ${d.invoice_number}`,
								// what other cheques already promise is not asked of this one again
								owed_paise: Math.max(d.outstanding_paise - d.in_cheques_paise, 0),
								kind: 'invoice' as const
							}
						]
					: []
			)
			.filter((t) => t.owed_paise > 0),
		...tokenOrders
			.map((o) => ({
				order_id: o.id,
				label: `Advance for ${o.number_display}`,
				owed_paise: Math.max(o.grand_total_paise - (promised[o.id] ?? 0), 0),
				kind: 'token' as const
			}))
			.filter((t) => t.owed_paise > 0)
	];
	const at = first ? targets.findIndex((t) => t.order_id === first) : -1;
	return at > 0 ? [targets[at], ...targets.slice(0, at), ...targets.slice(at + 1)] : targets;
}

/** What a read allocation says it pays: "Invoice INV-0007", or the token of an order not yet invoiced. */
export function allocationLabel(
	a: Pick<ChequeDto['allocations'][number], 'order_number' | 'invoice_number'>
): string {
	if (a.invoice_number) return `Invoice ${a.invoice_number}`;
	return a.order_number ? `Advance for ${a.order_number}` : 'Order';
}

/**
 * What an existing cheque can be changed to pay. The cheque's own lines count as owed again (its promise is not
 * "another cheque's"); a line on an order the readers no longer list stays as it is. After clearance the lines that
 * were paid are fixed (Go: `cheque_allocation_fixed`), so only the other orders are offered, for the unallocated rest.
 */
export function editTargets(
	c: Pick<ChequeDto, 'id' | 'state' | 'allocations'>,
	dues: Parameters<typeof allocationTargets>[0],
	tokenOrders: Parameters<typeof allocationTargets>[1],
	others: ReadonlyArray<Pick<ChequeDto, 'id' | 'state' | 'allocations'>>
): AllocationTarget[] {
	const own = new Map(c.allocations.map((a) => [a.order_id, a.amount_paise]));
	const counted = c.state === 'in_hand' || c.state === 'deposited';
	const offered = allocationTargets(
		dues.map((d) => ({
			...d,
			in_cheques_paise: counted
				? Math.max(d.in_cheques_paise - ((d.order_id && own.get(d.order_id)) || 0), 0)
				: d.in_cheques_paise
		})),
		tokenOrders,
		{ promised: promisedByOrder(others.filter((o) => o.id !== c.id)) }
	);
	if (c.state === 'cleared') return offered.filter((t) => !own.has(t.order_id));
	const kept: AllocationTarget[] = c.allocations.map((a) => ({
		order_id: a.order_id,
		label: allocationLabel(a),
		owed_paise: Math.max(
			a.amount_paise,
			offered.find((t) => t.order_id === a.order_id)?.owed_paise ?? 0
		),
		kind: a.invoice_number ? 'invoice' : 'token'
	}));
	return [...kept, ...offered.filter((t) => !own.has(t.order_id))];
}

/** Go takes 1 to 24 cheques in one set. */
export const MAX_SERIES = 24;

/** One cheque of a post-dated set (what Go's series endpoint takes for each). */
export type SeriesCheque = {
	number: string;
	cheque_date: string;
	amount_paise: number;
};

/**
 * The cheques of a post-dated set the person typed the first of: consecutive numbers (the drawer's book), one a
 * month, the same amount. The numbers are six digits, so a set that would run past 999999 is empty (the form says so).
 */
export function chequeSeries(
	first: { number: string; cheque_date: string; amount_paise: number },
	count: number
): SeriesCheque[] {
	const start = Number(first.number);
	const date = fromDateOnly(first.cheque_date);
	if (!/^\d{6}$/.test(first.number) || !date || !Number.isInteger(count)) return [];
	if (count < 1 || count > MAX_SERIES || start + count - 1 > 999_999) return [];
	return Array.from({ length: count }, (_, i) => ({
		number: String(start + i).padStart(6, '0'),
		cheque_date: toDateOnly(date.add({ months: i })),
		amount_paise: first.amount_paise
	}));
}

/** One line of the allocation editor: a target and what this cheque puts on it. */
export interface AllocationLine extends AllocationTarget {
	amount_paise: number;
}

/** The steps the caller may take on a cheque in its state (each also needs the reconcile permission). */
export interface ChequeStepsVm {
	deposit: boolean;
	clear: boolean;
	bounce: boolean;
	represent: boolean;
	handBack: boolean;
	notice: boolean;
	settle: boolean;
	/** The Section 138 complaint: only once the notice was served and the drawer's days to pay are over. */
	complaint: boolean;
	/** The step that brought the cheque where it is, recorded by mistake, taken back. */
	undo: ChequeUndoStep | null;
}

export type ChequeUndoStep = 'deposit' | 'clearance' | 'settlement';
const UNDOABLE: Partial<Record<ChequeDto['state'], ChequeUndoStep>> = {
	deposited: 'deposit',
	cleared: 'clearance',
	settled: 'settlement'
};
export const UNDO_STEP_COPY: Record<
	ChequeUndoStep,
	{ label: string; undone: string; effect: string }
> = {
	deposit: {
		label: 'Undo deposit',
		undone: 'Deposit undone',
		effect: 'The cheque is in hand again.'
	},
	clearance: {
		label: 'Undo clearance',
		undone: 'Clearance undone',
		effect: 'The cheque is in clearing again and the customer owes the money.'
	},
	settlement: {
		label: 'Undo settlement',
		undone: 'Settlement undone',
		effect: 'The cheque is bounced again.'
	}
};

/** Change what the cheque pays; after clearance only its unallocated rest (needs the record permission, not reconcile). */
export const canAllocate = (c: Pick<ChequeDto, 'state' | 'unallocated_paise'>): boolean =>
	c.state === 'in_hand' ||
	c.state === 'deposited' ||
	c.state === 'bounced' ||
	(c.state === 'cleared' && c.unallocated_paise > 0);

export function chequeSteps(c: ChequeDto): ChequeStepsVm {
	const open =
		c.legal && (c.legal.stage === 'notice_pending' || c.legal.stage === 'awaiting_service');
	const running =
		c.legal && !['settled', 'complaint_filed', 'not_eligible'].includes(c.legal.stage);
	return {
		deposit: c.state === 'in_hand' && c.days_to_date <= 0 && c.days_to_stale >= 0,
		clear: c.state === 'deposited',
		// a late return memo can arrive after clearance: Go takes the money back and the customer owes it again
		bounce: c.state === 'deposited' || c.state === 'cleared',
		represent: c.state === 'bounced' && c.days_to_stale >= 0,
		handBack: c.state === 'in_hand',
		notice: c.state === 'bounced' && Boolean(open || c.legal?.stage === 'payment_window'),
		settle: c.state === 'bounced' && Boolean(running),
		complaint: c.state === 'bounced' && c.legal?.stage === 'complaint_window',
		undo: UNDOABLE[c.state] ?? null
	};
}

export const RETURN_REASON_LABELS: Record<ReturnReason, string> = {
	insufficient_funds: 'Insufficient funds',
	exceeds_arrangement: 'Exceeds arrangement',
	payment_stopped: 'Payment stopped',
	account_closed: 'Account closed',
	signature_mismatch: 'Signature mismatch',
	technical: 'Technical (not a Section 138 case)'
};

export const returnReasonOptions = (): Array<{ value: ReturnReason; label: string }> =>
	(Object.keys(RETURN_REASON_LABELS) as ReturnReason[]).map((value) => ({
		value,
		label: RETURN_REASON_LABELS[value]
	}));

// ── The Section 138 clock ───────────────────────────────────────────

/** A deadline is red only when five days away or past; otherwise it is plain. */
const LEGAL_RED_DAYS = 5;

export interface LegalStepVm {
	label: string;
	date: string;
	state: 'done' | 'running' | 'ahead';
	urgent: boolean;
}

const STAGE_LABELS: Record<ChequeLegal['stage'], string> = {
	not_eligible: 'No legal clock: a technical return',
	notice_pending: 'Send the demand notice',
	awaiting_service: 'Notice sent: record the day it was served',
	payment_window: 'The drawer has until this day to pay',
	complaint_window: 'Complaint window is open',
	complaint_filed: 'Complaint filed',
	settled: 'Settled: the drawer paid',
	lapsed: 'A deadline passed'
};
export const legalStageLabel = (stage: ChequeLegal['stage']): string => STAGE_LABELS[stage];

/** The three deadlines of the clock as stones: notice, payment, complaint. */
export function legalSteps(l: ChequeLegal): LegalStepVm[] {
	const steps: Array<[string, string | null, 'notice' | 'payment' | 'complaint']> = [
		['Notice by', l.notice_due_by, 'notice'],
		['Payment by', l.payment_due_by, 'payment'],
		['Complaint by', l.complaint_by, 'complaint']
	];
	// a lapsed clock has no running deadline: every date it had has passed, and the last of them is the one missed
	const lapsedAt =
		l.stage === 'lapsed' ? steps.findLast(([, date]) => date !== null)?.[2] : undefined;
	const urgent = (key: string) =>
		key === lapsedAt ||
		(l.next_deadline_of === key && l.days_left !== null && l.days_left <= LEGAL_RED_DAYS);
	const stateOf = (key: 'notice' | 'payment' | 'complaint'): LegalStepVm['state'] => {
		if (l.stage === 'settled' || l.stage === 'complaint_filed') return 'done';
		if (l.stage === 'lapsed') return steps.find(([, , k]) => k === key)?.[1] ? 'done' : 'ahead';
		if (l.next_deadline_of === key) return 'running';
		const order = ['notice', 'payment', 'complaint'];
		return l.next_deadline_of && order.indexOf(key) < order.indexOf(l.next_deadline_of)
			? 'done'
			: 'ahead';
	};
	return steps.map(([label, date, key]) => ({
		label,
		date: date ? formatDate(date) : 'after service',
		state: stateOf(key),
		urgent: urgent(key)
	}));
}

// ── Receipts ────────────────────────────────────────────────────────

/**
 * The query of the Receipts list: the bar's filters, the customer or order the list was opened for, the search once it is
 * long enough, and the sort. A filter that is not set is not sent.
 */
export const receiptListParams = (
	filters: { status?: string[]; method?: string[]; received_from?: string; received_to?: string },
	link: { customerLeadId?: string; orderId?: string },
	search: string,
	sort: string
): ReceiptsParams => ({
	sort,
	status: filters.status,
	method: filters.method,
	received_from: filters.received_from,
	received_to: filters.received_to,
	customer_lead_id: link.customerLeadId,
	order_id: link.orderId,
	q: serverSearchText(search)
});

/** One receipt of the list: its number and customer, how and when it came, what it is (`status`, the credit feature's word for it), and what it is worth. */
export const receiptRow = (r: ReceiptRow, status: StatusVm): PaymentRowVm => ({
	id: r.id,
	title: `${r.number} · ${r.customer_name || 'Customer'}`,
	sub: [
		paymentMethodLabel(r.method),
		r.reference,
		r.order_number ? `for ${r.order_number}` : undefined
	]
		.filter(Boolean)
		.join(' · '),
	meta: formatDate(r.received_on),
	amount_paise: r.amount_paise,
	status,
	struck: r.cancelled_at !== undefined
});

/** Go's body for a return against an opening bill: a free line carries its rate and no value. */
export const toOpeningReturnBody = (v: OpeningReturnForm): OpeningReturnBody => ({
	reason: v.reason,
	lines: v.lines.map((l) => ({
		product_id: l.product_id,
		batch_id: l.batch_id,
		qty: l.qty,
		condition: l.condition,
		gst_rate_bps: billSlabFromText(
			l.gst_rate
		) as OpeningReturnBody['lines'][number]['gst_rate_bps'],
		...(l.supply === 'free'
			? { free: true }
			: { unit_taxable_paise: rupeesToPaise(l.unit_value_rupees) })
	}))
});
