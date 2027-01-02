/**
 * The named factories the tests use: each is one line over `fake(schema)` (which optional fields a realistic record
 * carries, a hint or two) plus, where a random value would break one, the DTO's invariant as a tiny refinement.
 * A test asserts on what it overrides (`fakeLead({ contact_name: 'Sharma Medicals' })`), never on a generated value.
 *
 * A refinement never touches a field the caller set, so `fakeOrder({ items, grand_total_paise: 1 })` is still allowed
 * (and still has to pass the schema).
 */
import type { z } from 'zod';
import {
	AuditEventDto,
	BankAccountDto,
	BatchDto,
	ChequeDto,
	ChequeLegalDto,
	CompanyGstRateDto,
	ConsignmentNoteDto,
	ApprovalDto,
	CreditNoteDto,
	CreditNoteRestockDto,
	ReceiptDto,
	HeldMoneyDto,
	CancellationDto,
	EffectDismissalDto,
	ChequeInHandDto,
	OrderTokenDto,
	CustomerCreditsDto,
	ApplicationLineDto,
	ReceiptRowDto,
	SchemeDetailDto,
	WriteOffDto,
	CreatedNumberResponse,
	BulkChangeResponse,
	CrmLeadDto,
	CustomerAccountDto,
	CustomerAccountRowDto,
	DataCompleteness,
	InvoiceTaxLineDto,
	DrugLicenceDto,
	LeadLicenceDto,
	DepositSlipDto,
	HandoverPreviewDto,
	HomeSummary,
	InboxRow,
	EmailChangeRequestDto,
	ImpersonationSessionDto,
	InvoiceDto,
	LeadNoteDto,
	InvoiceRowDto,
	MemberHitDto,
	MovementDto,
	NotificationDto,
	OrderDto,
	OrderLineItemDto,
	PaymentDto,
	PermissionRequestDto,
	PersonDto,
	PlatformAccessDto,
	PlatformStatsResponse,
	ProductDto,
	PurchaseBill,
	PurchaseBillLine,
	PurchaseBillPreview,
	PurchaseChallan,
	PurchaseDebitNote,
	PurchaseCreditApplication,
	PurchaseSupplierCredits,
	PurchaseGoodsReceipt,
	PurchaseMaterial,
	PurchaseOrder,
	PurchasePayableRow,
	PurchasePayment,
	PurchaseSupplier,
	QuotationDto,
	ReceivableDto,
	OpeningReceivableDto,
	OpeningPayableDto,
	ReminderDto,
	RoleDto,
	SearchPersonHit,
	TenantDto,
	UserDto,
	UserHandoverDto,
	DashboardResponse,
	WorkItemDto
} from '../../../src/lib/api/generated/openapi-zod.ts';
import { FAKE_NOW, dayOf, later, pastInstant } from './clock.ts';
import { fake, type FakeOptions, type Overrides, type Refine, type RefineContext } from './fake.ts';
import type { Hints } from './hints.ts';
import { NOTES, ROLE_NAMES } from './india.ts';

export type Factory<S extends z.ZodType> = (
	overrides?: Overrides<S>,
	options?: Pick<FakeOptions, 'seed' | 'optionals' | 'include' | 'hints' | 'lenient'>
) => z.output<S>;

type Rec = Record<string, any>;

/** A factory: the schema, the record's defaults (`include`, `hints`) and its refinement. */
function factory<S extends z.ZodType>(
	schema: S,
	spec: Pick<FakeOptions, 'include' | 'hints'> & { refine?: Refine<Rec> } = {}
): Factory<S> {
	return (overrides, options = {}) =>
		fake(schema, overrides, {
			...options,
			// a caller's `include` is the whole list (`[]`: only what Go requires)
			include: options.include ?? spec.include,
			hints: { ...spec.hints, ...options.hints },
			refine: spec.refine as Refine<z.output<S>> | undefined
		});
}

// ── refinements ─────────────────────────────────────────────────────

const HOUR = 3_600_000;
const set = (v: Rec, c: RefineContext, key: string, value: unknown) => {
	if (!c.isGiven(key)) v[key] = value;
};
const drop = (v: Rec, c: RefineContext, key: string | undefined) => {
	if (key && !c.isGiven(key)) delete v[key];
};

interface Lifecycle {
	/** The field holding the state. */
	state: string;
	/** The instant the record began, which every step follows (default `created_at`). */
	from?: string;
	/** The happy path, in order; `stamps` names the timestamp each step writes. */
	path: readonly string[];
	stamps: Readonly<Record<string, string>>;
	/** States off the path: their timestamp, their reason, and the last path step they keep (if any). */
	ends?: Readonly<Record<string, { at?: string; reason?: string; after?: string }>>;
}

/**
 * Status vs timestamps: every step the record reached has its timestamp, in order after `created_at`, and no step it
 * did not reach has one; an end state (cancelled, lost, failed) has its own timestamp and reason.
 */
function lifecycle(spec: Lifecycle): Refine<Rec> {
	const ends = spec.ends ?? {};
	const endKeys = Object.values(ends).flatMap((e) => [e.at, e.reason]);
	return (v, c) => {
		const state = v[spec.state] as string;
		const end = ends[state];
		const reached = spec.path.indexOf(end ? (end.after ?? '') : state);
		const steps = spec.path.filter((s, i) => i <= reached && spec.stamps[s]).length + (end ? 1 : 0);
		const from = spec.from ?? 'created_at';
		// leave room before the clock for every step (each a few hours to a day after the last)
		const room = FAKE_NOW - (steps + 1) * 26 * HOUR;
		if (!c.isGiven(from) && !(Date.parse(v[from]) <= room)) v[from] = new Date(room).toISOString();
		let t: string = typeof v[from] === 'string' ? v[from] : new Date(room).toISOString();
		const next = (key: string) => {
			const mine = c.given[key];
			t = typeof mine === 'string' ? mine : later(t, c.f.number.int({ min: 2, max: 26 }));
			set(v, c, key, t);
		};
		spec.path.forEach((s, i) => {
			const key = spec.stamps[s];
			if (key && i <= reached) next(key);
			else drop(v, c, key);
		});
		for (const key of endKeys) if (!end || (key !== end.at && key !== end.reason)) drop(v, c, key);
		if (end?.at) next(end.at);
		if (end?.reason) set(v, c, end.reason, c.f.helpers.arrayElement(NOTES));
	};
}

/**
 * A bill's money, by Go's rule (`common/gsttax`): subtotal is the lines; each line's tax is worked out by head, CGST and
 * SGST each half the rate rounded half up (a supply within the state); the tax is the heads; the grand total is the
 * subtotal, the tax and the round-off (none).
 */
const totals: Refine<Rec> = (v, c) => {
	const lines = (v.items ?? []) as Array<{
		quantity: number;
		unit_sale_paise: number;
		gst_rate_bps: number;
	}>;
	const net = (l: (typeof lines)[number]) => l.quantity * l.unit_sale_paise;
	const head = (l: (typeof lines)[number]) =>
		Math.floor((net(l) * l.gst_rate_bps + 10_000) / 20_000);
	set(
		v,
		c,
		'subtotal_paise',
		lines.reduce((sum, l) => sum + net(l), 0)
	);
	set(
		v,
		c,
		'cgst_paise',
		lines.reduce((sum, l) => sum + head(l), 0)
	);
	set(v, c, 'sgst_paise', v.cgst_paise);
	set(v, c, 'igst_paise', 0);
	set(v, c, 'round_off_paise', 0);
	set(v, c, 'tax_paise', v.cgst_paise + v.sgst_paise + v.igst_paise);
	set(v, c, 'grand_total_paise', v.subtotal_paise + v.tax_paise + v.round_off_paise);
};

const both =
	(...refines: Refine<Rec>[]): Refine<Rec> =>
	(v, c) => {
		for (const r of refines) r(v, c);
	};

/**
 * Stock buckets (Go's `Batch.Buckets`): reserved and quarantined are part of on-hand, what is left is free, and free
 * stock is available while the batch is sellable, unsellable once it is past the company's cut-off.
 */
function buckets(prefix: 'quantity' | 'stock'): Refine<Rec> {
	const k = (name: string) => `${prefix}_${name}`;
	return (v, c) => {
		const onHand = v[k('on_hand')] as number;
		set(v, c, k('reserved'), c.f.number.int({ min: 0, max: Math.floor(onHand / 10) }));
		set(v, c, k('quarantined'), 0);
		const free = Math.max(0, onHand - v[k('reserved')] - v[k('quarantined')]);
		const sellable = prefix === 'stock' || v.sellable !== false;
		set(v, c, k('available'), sellable ? free : 0);
		set(v, c, k('unsellable'), sellable ? 0 : free);
	};
}

/** A batch's dates: it expires at the end of its printed month and is sold until the end of the month before. */
const batchDates: Refine<Rec> = (v, c) => {
	// a batch an import left without an expiry has no dates from it and is not sellable (BFF 5q, Task 2)
	if (v.expiry_month === null) {
		for (const key of ['expiry_date', 'last_sellable_day']) set(v, c, key, null);
		set(v, c, 'past_printed_expiry', false);
		set(v, c, 'sellable', false);
		return;
	}
	const [y, m] = (v.expiry_month as string).split('-').map(Number) as [number, number];
	set(v, c, 'expiry_date', new Date(Date.UTC(y, m, 0)).toISOString());
	set(v, c, 'last_sellable_day', new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10));
	set(v, c, 'past_printed_expiry', Date.UTC(y, m, 0) < FAKE_NOW);
	if (v.mrp_paise !== null)
		set(v, c, 'purchase_price_paise', Math.round((v.mrp_paise as number) * 0.6));
};

/** A batch is on sale unless a test blocks it. */
const unblocked: Refine<Rec> = (v, c) => {
	set(v, c, 'blocked', false);
	set(v, c, 'block_reason', null);
};

/** A record is updated after it is created. */
const touched: Refine<Rec> = (v, c) => {
	if (Date.parse(v.updated_at) < Date.parse(v.created_at))
		set(v, c, 'updated_at', later(v.created_at, c.f.number.int({ min: 1, max: 72 })));
};

/** The label Go prints for a GST rate is its percentage; a medicine an import left without a rate has none. */
const gstLabel: Refine<Rec> = (v, c) =>
	v.gst_rate_bps === null
		? drop(v, c, 'gst_rate_label')
		: set(v, c, 'gst_rate_label', `${v.gst_rate_bps / 100}%`);

/** An overdue task was due before the clock. */
const overdue: Refine<Rec> = (v, c) => {
	if (v.state === 'overdue') set(v, c, 'due_at', pastInstant(c.f, 7));
};

/** A document's printed number: its series prefix and four digits. */
const DOC = (prefix: string): Hints => ({
	number_display: ({ f }) => `${prefix}-${f.number.int({ min: 1000, max: 9999 })}`
});

// ── the factories ───────────────────────────────────────────────────

// a lead's state is a GST state code with its name beside it (BFF 5k): both from the lead's one place
export const fakeLead = factory(CrmLeadDto, {
	include: [
		'city',
		'district',
		'state_code',
		'state',
		'pincode',
		'business_type',
		'medicine_system'
	],
	refine: lifecycle({
		state: 'stage',
		path: ['new', 'contacted', 'interested', 'negotiation', 'converted'],
		stamps: { converted: 'converted_at' },
		ends: { lost: { at: 'lost_at', reason: 'lost_reason', after: 'contacted' } }
	})
});

/** A bill's lines say what they are (and its MRP), as Go prints them. */
const LINE_FIELDS = ['description', 'unit_mrp_paise'];
const BILL_LINES = LINE_FIELDS.map((k) => `items.${k}`);

/** A line is sold at or below its MRP (a quarter under it, as a PCD rate usually is). */
const mrp = (line: Rec) => {
	if (typeof line.unit_mrp_paise === 'number')
		line.unit_mrp_paise = Math.ceil((line.unit_sale_paise * 1.25) / 100) * 100;
};
const lineMrp: Refine<Rec> = (v, c) => {
	if (!c.isGiven('unit_mrp_paise')) mrp(v);
};
const linesMrp: Refine<Rec> = (v, c) => {
	if (!c.isGiven('items')) for (const line of v.items as Rec[]) mrp(line);
};

export const fakeOrderLine = factory(OrderLineItemDto, { include: LINE_FIELDS, refine: lineMrp });

const ORDER_PATH = [
	'quotation_draft',
	'quotation_approved',
	'token_paid',
	'confirmed',
	'packed',
	'invoiced',
	'dispatched',
	'delivered',
	'complete'
];
export const fakeOrder = factory(OrderDto, {
	include: BILL_LINES,
	refine: both(
		linesMrp,
		totals,
		lifecycle({
			state: 'state',
			path: ORDER_PATH,
			stamps: {
				confirmed: 'confirmed_at',
				packed: 'packed_at',
				invoiced: 'invoiced_at',
				dispatched: 'dispatched_at',
				delivered: 'delivered_at',
				complete: 'completed_at'
			},
			ends: { cancelled: { at: 'cancelled_at', reason: 'cancellation_reason' } }
		})
	)
});

export const fakeQuotation = factory(QuotationDto, {
	include: BILL_LINES,
	hints: DOC('QT'),
	refine: both(
		linesMrp,
		totals,
		lifecycle({
			state: 'state',
			path: ['draft', 'approved'],
			stamps: {},
			ends: { rejected: { reason: 'rejection_reason', after: 'draft' } }
		})
	)
});

export const fakeInvoice = factory(InvoiceDto, {
	include: BILL_LINES,
	hints: DOC('INV'),
	refine: both(linesMrp, totals)
});

/**
 * An invoice ROW's money, as Go's own record carries it: the grand total is the taxable value, the three heads and the
 * round-off; a settled invoice (paid or cancelled) owes nothing, every other one owes its whole total. An overdue row
 * was due before the clock (Go works the status out from the due date, so a fixture must agree with itself).
 */
const invoiceRowMoney: Refine<Rec> = (v, c) => {
	set(
		v,
		c,
		'grand_total_paise',
		v.taxable_paise + v.cgst_paise + v.sgst_paise + v.igst_paise + v.round_off_paise
	);
	const settled = v.status === 'paid' || v.status === 'cancelled';
	set(v, c, 'outstanding_paise', settled ? 0 : v.grand_total_paise);
	if (v.status === 'overdue') set(v, c, 'due_on', dayOf(pastInstant(c.f, 7)));
};
/** One row of the Invoices list (`GET /orders/invoices`): what the buyer owes on one invoice, and its status. */
export const fakeInvoiceRow = factory(InvoiceRowDto, {
	hints: DOC('INV'),
	refine: invoiceRowMoney
});
/**
 * A credit note's GST adds up as Go works it out (BFF 5k, GOR-I6): each credited line's heads are CGST and SGST, each
 * half its rate rounded half up (a supply within the state, as the invoice's `totals`); the note's taxable value and
 * heads are its lines'; the amount is those plus the round-off (none).
 */
const creditNoteMoney: Refine<Rec> = (v, c) => {
	if (!c.isGiven('lines')) {
		for (const l of v.lines as Rec[]) {
			const head = Math.floor((l.taxable_value_paise * l.gst_rate_bps + 10_000) / 20_000);
			Object.assign(l, { cgst_paise: head, sgst_paise: head, igst_paise: 0 });
		}
	}
	const sum = (key: string) => (v.lines as Rec[]).reduce((s, l) => s + (l[key] as number), 0);
	for (const key of ['taxable_value_paise', 'cgst_paise', 'sgst_paise', 'igst_paise'])
		set(v, c, key, sum(key));
	set(v, c, 'round_off_paise', 0);
	set(
		v,
		c,
		'amount_paise',
		v.taxable_value_paise + v.cgst_paise + v.sgst_paise + v.igst_paise + v.round_off_paise
	);
};
/** A receipt as the list reads it, and as its record reads it (with what cancelling it would ask). */
const RECEIPT_HINTS: Hints = {
	number: ({ f }) => `RCT-${f.number.int({ min: 1000, max: 9999 })}`
};
export const fakeReceiptRow = factory(ReceiptRowDto, { hints: RECEIPT_HINTS });
export const fakeReceipt = factory(ReceiptDto, { hints: RECEIPT_HINTS });
/** What cancelling an order or a receipt would free: the amount, the receipts it sits on and the choices Go offers. */
export const fakeHeldMoney = factory(HeldMoneyDto);
/** How a cancelled order's money settles: the test sets the money, the settlement and whether it stalled. */
export const fakeCancellation = factory(CancellationDto);
/** Who dismissed a failed order step of a receipt cancel, when and why. */
export const fakeEffectDismissal = factory(EffectDismissalDto);
/** A cheque in hand that holds an order's cancel back. */
export const fakeChequeInHand = factory(ChequeInHandDto);
/** A free-quantity scheme as its record reads it. */
export const fakeScheme = factory(SchemeDetailDto);
/** The token an order holds. */
export const fakeOrderToken = factory(OrderTokenDto);
/** A customer's credits still to apply. */
export const fakeCustomerCredits = factory(CustomerCreditsDto);
/** One bill a receipt or credit is set against, and how much. */
export const fakeApplicationLine = factory(ApplicationLineDto);
export const fakeCreditNote = factory(CreditNoteDto, {
	hints: { ...DOC('CN'), kind: () => 'credit_note' },
	refine: creditNoteMoney
});
/** The goods a credit note takes back, and how far their movement has got. */
export const fakeCreditNoteRestock = factory(CreditNoteRestockDto);
export const fakeWriteOff = factory(WriteOffDto, { hints: DOC('WO') });
/** What a create answers (`201 { id, number }`): the new record's id and its number as people say it. */
export const fakeCreatedNumber = factory(CreatedNumberResponse, {
	hints: { number: ({ f }) => `DOC-${f.number.int({ min: 1000, max: 9999 })}` }
});

/**
 * A discount or write-off approval request: a discount names a quotation revision, a write-off an order's invoice; a
 * pending one has no decision; a rejected one says why.
 */
export const fakeApproval = factory(ApprovalDto, {
	include: ['requester_name'],
	refine: (v, c) => {
		if (v.kind === 'discount') {
			for (const k of ['order_id', 'invoice_id', 'write_off_id']) drop(v, c, k);
		} else {
			for (const k of ['quotation_id', 'revision_number']) drop(v, c, k);
		}
		if (v.state === 'pending') {
			for (const k of [
				'decided_by_membership_id',
				'decided_by_name',
				'decided_at',
				'decision_reason'
			])
				drop(v, c, k);
		}
		if (v.state === 'rejected') set(v, c, 'decision_reason', c.f.helpers.arrayElement(NOTES));
	}
});
export const fakePayment = factory(PaymentDto);

/** Go's receivable adds up (a database CHECK, BFF 5k GOR-M14): billed − received − credited − written off + charges. */
const receivableAddsUp: Refine<Rec> = (v, c) =>
	set(
		v,
		c,
		'outstanding_paise',
		v.billed_paise - v.received_paise - v.credited_paise - v.written_off_paise + v.charges_paise
	);
/**
 * A receivable row is one document (BFF 5q, Task 9): an invoice (`invoice_id` and `order_id`, no opening receivable)
 * or an opening receivable (`opening_receivable_id`, no invoice or order); `document_id` is that document's id. An
 * invoice unless the test names an opening.
 */
const receivableDocument: Refine<Rec> = (v, c) => {
	const opening = c.isGiven('document_kind')
		? v.document_kind === 'opening'
		: c.isGiven('opening_receivable_id') && v.opening_receivable_id !== null;
	set(v, c, 'document_kind', opening ? 'opening' : 'invoice');
	for (const key of opening ? ['invoice_id', 'order_id'] : ['opening_receivable_id'])
		set(v, c, key, null);
	set(v, c, 'document_id', opening ? v.opening_receivable_id : v.invoice_id);
};
/** What a customer owes on one invoice: a due date as `YYYY-MM-DD` and a status that matches it is the test's to set. */
export const fakeReceivable = factory(ReceivableDto, {
	hints: DOC('INV'),
	refine: both(receivableDocument, receivableAddsUp)
});
/** What a customer owed at the cut-over, imported from the old books (one bill, or the ledger difference). */
export const fakeOpeningReceivable = factory(OpeningReceivableDto);
/** What the company owed a supplier at the cut-over, imported from the old books (a bill, the difference, on account). */
export const fakeOpeningPayable = factory(OpeningPayableDto);
/** A cheque, dated as `YYYY-MM-DD`; its state, dates and days-to are the test's to set. */
export const fakeCheque = factory(ChequeDto);
/** The Section 138 clock of a bounced cheque. */
export const fakeChequeLegal = factory(ChequeLegalDto);
/** A customer's credit account: the state and the position are the test's to set. */
export const fakeCustomerAccount = factory(CustomerAccountDto);
/** A row of the Payments > Customers list (the account's terms, limit and hold, and what is owed and overdue). */
export const fakeCustomerAccountRow = factory(CustomerAccountRowDto);
/** One row of an invoice's HSN summary (GSTR-1): an HSN and rate with their taxable value and heads. */
export const fakeInvoiceTaxLine = factory(InvoiceTaxLineDto);
/** A bank deposit slip; `cheques` is on the one read. */
export const fakeDepositSlip = factory(DepositSlipDto);
/** One of the company's bank accounts (the number is masked). */
export const fakeBankAccount = factory(BankAccountDto);
/** One of the company's drug licences: its forms, validity and state are the test's to set. */
export const fakeDrugLicence = factory(DrugLicenceDto);
/** One drug licence recorded on a lead. */
export const fakeLeadLicence = factory(LeadLicenceDto);

/** A docket is the carrier's number for a note that has left: a pending note has none. */
const docket: Refine<Rec> = (v, c) => {
	if (v.status === 'pending') drop(v, c, 'docket_number');
};

/**
 * Go's dispatch saga on a note (X4E-4): a note being dispatched has been asked for (`dispatch_requested_at`), one whose
 * dispatch was refused carries the request and why (`dispatch_failure`, one of the five codes), and no other note
 * carries either.
 */
const DISPATCH_FAILURES = [
	'order_not_invoiced',
	'order_not_dispatchable',
	'order_stock_not_held',
	'order_stock_mismatch',
	'order_stock_expired'
] as const;
const dispatchSaga: Refine<Rec> = (v, c) => {
	const asked = v.status === 'dispatching' || v.status === 'dispatch_failed';
	if (!asked) {
		drop(v, c, 'dispatch_requested_at');
		drop(v, c, 'dispatch_failure');
		drop(v, c, 'stalled');
		return;
	}
	// asked a minute or two ago; Go says `stalled` from five minutes on, so a stalled note was asked ten minutes ago
	const stalled = c.isGiven('stalled') && v.stalled === true;
	set(
		v,
		c,
		'dispatch_requested_at',
		new Date(FAKE_NOW - (stalled ? 10 * 60_000 : 90_000)).toISOString()
	);
	if (v.status === 'dispatching' && FAKE_NOW - Date.parse(v.dispatch_requested_at) >= 5 * 60_000)
		set(v, c, 'stalled', true);
	else drop(v, c, 'stalled');
	if (v.status === 'dispatch_failed')
		set(v, c, 'dispatch_failure', {
			code: c.f.helpers.arrayElement(DISPATCH_FAILURES),
			failed_at: new Date(Date.parse(v.dispatch_requested_at) + 30_000).toISOString()
		});
	else drop(v, c, 'dispatch_failure');
};

/** A note is below the e-way threshold unless a test says otherwise. */
const belowEway: Refine<Rec> = (v, c) => set(v, c, 'eway_needed', false);

export const fakeConsignmentNote = factory(ConsignmentNoteDto, {
	include: ['docket_number', 'expected_delivery_at'],
	refine: both(
		docket,
		belowEway,
		dispatchSaga,
		lifecycle({
			state: 'status',
			path: ['pending', 'dispatched', 'in_transit', 'delivered'],
			stamps: {
				dispatched: 'dispatched_at',
				in_transit: 'in_transit_at',
				delivered: 'delivered_at'
			},
			ends: { failed: { at: 'failed_at', reason: 'failure_reason', after: 'dispatched' } }
		})
	)
});

// ── Purchase ────────────────────────────────────────────────────────

/** A bill's money adds up: the total is the taxable value plus the tax, and what is owing is the total less what was settled. */
const billMoney: Refine<Rec> = (v, c) => {
	set(v, c, 'total_paise', v.taxable_paise + v.cgst_paise + v.sgst_paise + v.igst_paise);
	set(v, c, 'outstanding_paise', Math.max(0, v.total_paise - v.paid_paise - v.debited_paise));
};

export const fakePurchaseSupplier = factory(PurchaseSupplier, {
	include: ['gstin', 'pan', 'phone', 'payment_terms_days', 'msme_category']
});
export const fakePurchaseMaterial = factory(PurchaseMaterial, { include: ['hsn'] });
export const fakePurchaseOrder = factory(PurchaseOrder, { include: ['expected_on'] });
/**
 * Go's purchase saga on a receipt or a debit note (X4E-5): a document is settled (`received` / `issued`) unless the
 * test says otherwise. A pending one has waited a minute or two, or five minutes and more when it is `stalled` (Go says
 * so from five minutes on, so a stalled one was recorded ten minutes ago), and carries no failure; a failed one carries
 * why, a little after it was recorded; no other document carries `failure`.
 */
function purchaseSaga(settled: string, failure: Refine<Rec>): Refine<Rec> {
	return (v, c) => {
		if (!c.isGiven('status')) v.status = settled;
		if (v.status === 'pending') {
			const stalled = c.isGiven('stalled') && v.stalled === true;
			set(v, c, 'created_at', new Date(FAKE_NOW - (stalled ? 10 * 60_000 : 90_000)).toISOString());
			set(v, c, 'stalled', FAKE_NOW - Date.parse(v.created_at) >= 5 * 60_000);
		} else set(v, c, 'stalled', false);
		if (v.status === 'failed') failure(v, c);
		else drop(v, c, 'failure');
	};
}
const failedAt = (v: Rec) => new Date(Date.parse(v.created_at) + 30_000).toISOString();
const receiptFailure: Refine<Rec> = (v, c) =>
	set(v, c, 'failure', {
		code: c.f.helpers.arrayElement([
			'product_not_found',
			'product_inactive',
			'batch_mismatch',
			'batch_expired',
			'invalid_batch'
		]),
		line_no: c.f.number.int({ min: 1, max: 5 }),
		failed_at: failedAt(v)
	});
const debitNoteFailure: Refine<Rec> = (v, c) =>
	set(v, c, 'failure', {
		code: c.f.helpers.arrayElement(['batch_not_found', 'not_quarantined']),
		failed_at: failedAt(v)
	});

export const fakeGoodsReceipt = factory(PurchaseGoodsReceipt, {
	refine: purchaseSaga('received', receiptFailure)
});
export const fakePurchaseBill = factory(PurchaseBill, { refine: billMoney });
export const fakePurchaseBillLine = factory(PurchaseBillLine);
export const fakePurchaseBillPreview = factory(PurchaseBillPreview);
export const fakePurchasePayment = factory(PurchasePayment);
export const fakeDebitNote = factory(PurchaseDebitNote, {
	refine: purchaseSaga('issued', debitNoteFailure)
});
export const fakeChallan = factory(PurchaseChallan, { include: ['purpose'] });
export const fakePayable = factory(PurchasePayableRow);
export const fakePurchaseCreditApplication = factory(PurchaseCreditApplication);
export const fakeSupplierCredits = factory(PurchaseSupplierCredits);

export const fakeTenant = factory(TenantDto, {
	include: [
		'gst_number',
		'pan_number',
		'admin_phone',
		'locale',
		'time_zone',
		'date_format',
		'currency',
		...['street', 'city', 'district', 'state', 'state_code', 'pincode'].map(
			(k) => `admin_address.${k}`
		)
	],
	hints: { display_name: ({ record }) => record.maker.replace(/ Pvt Ltd$/, '') },
	refine: lifecycle({
		state: 'status',
		path: ['pending', 'active'],
		stamps: { active: 'activated_at' },
		ends: { suspended: { at: 'suspended_at', after: 'active' } }
	})
});

export const fakeMember = factory(UserDto, {
	include: ['designation', 'department', 'joined_at'],
	refine: lifecycle({
		state: 'status',
		from: 'joined_at',
		path: ['active'],
		stamps: {},
		ends: { inactive: { at: 'left_at', after: 'active' } }
	})
});

/** What a role normally is: custom, active, no permission yet (a test that asserts on one names it). */
const plainRole: Refine<Rec> = (v, c) => {
	set(v, c, 'is_active', true);
	set(v, c, 'is_system_default', false);
	set(v, c, 'is_super_admin', false);
	set(v, c, 'permissions', []);
};
export const fakeRole = factory(RoleDto, {
	include: ['member_count'],
	hints: { name: ({ f }) => f.helpers.arrayElement(ROLE_NAMES) },
	refine: plainRole
});

/** A person is active and in good standing unless suspended; a suspension has its reason and instant. */
const personStanding: Refine<Rec> = (v, c) => {
	set(v, c, 'is_active', true);
	set(v, c, 'is_globally_suspended', false);
	if (v.is_globally_suspended) {
		set(v, c, 'global_suspension_reason', c.f.helpers.arrayElement(NOTES));
		set(v, c, 'globally_suspended_at', later(v.created_at, c.f.number.int({ min: 2, max: 72 })));
	} else {
		drop(v, c, 'global_suspension_reason');
		drop(v, c, 'globally_suspended_at');
	}
};
export const fakePerson = factory(PersonDto, { refine: personStanding });

/** A permission request: who decided and when, and (when approved) until when, follow the state. */
const requestDecision: Refine<Rec> = (v, c) => {
	const decided = v.state !== 'pending';
	if (!decided) {
		for (const key of ['approver_membership_id', 'decided_at', 'decision_reason', 'expires_at'])
			drop(v, c, key);
		return;
	}
	set(v, c, 'approver_membership_id', c.f.string.uuid());
	set(v, c, 'decided_at', later(v.created_at, c.f.number.int({ min: 1, max: 48 })));
	if (v.state === 'approved') set(v, c, 'expires_at', later(v.decided_at, v.duration_days * 24));
	else drop(v, c, 'expires_at');
	if (v.state === 'denied') set(v, c, 'decision_reason', c.f.helpers.arrayElement(NOTES));
};
export const fakePermissionRequest = factory(PermissionRequestDto, {
	include: [],
	refine: both(requestDecision, touched)
});

/**
 * An email-change request (ADR 0078): a pending one has no decision; a decided one says who and when (denied: why),
 * a cancelled one says why it was cancelled. The tests say the state and the addresses they care about.
 */
const emailChangeDecision: Refine<Rec> = (v, c) => {
	if (v.state === 'pending') {
		for (const key of ['decided_by_membership_id', 'decided_at', 'decision_reason', 'cancel_cause'])
			drop(v, c, key);
		set(v, c, 'decided_by_staff', false);
		return;
	}
	set(v, c, 'decided_at', later(v.created_at, c.f.number.int({ min: 1, max: 48 })));
	if (v.state === 'cancelled') {
		set(v, c, 'cancel_cause', 'withdrawn');
		drop(v, c, 'decision_reason');
		drop(v, c, 'decided_by_membership_id');
		set(v, c, 'decided_by_staff', false);
		return;
	}
	drop(v, c, 'cancel_cause');
	if (!v.decided_by_staff) set(v, c, 'decided_by_membership_id', c.f.string.uuid());
	else drop(v, c, 'decided_by_membership_id');
	if (v.state === 'denied') set(v, c, 'decision_reason', c.f.helpers.arrayElement(NOTES));
	else drop(v, c, 'decision_reason');
};
export const fakeEmailChangeRequest = factory(EmailChangeRequestDto, {
	include: [],
	refine: both(emailChangeDecision, touched)
});

/** What deactivating a member would do (the dialog's counts, ADR 0077). */
export const fakeHandoverPreview = factory(HandoverPreviewDto, { include: [] });

/** What became of a deactivated member's work (ADR 0077): the tests say the statuses and the rows. */
export const fakeUserHandover = factory(UserHandoverDto, { include: [] });

/** An audit event that succeeded has no failure reason; one that failed says why. */
export const fakeAuditEvent = factory(AuditEventDto, {
	include: ['actor_name'],
	refine: (v, c) => {
		if (v.succeeded) drop(v, c, 'failure_reason');
		else set(v, c, 'failure_reason', c.f.helpers.arrayElement(NOTES));
	}
});

/** The platform's counts: companies are active or suspended. */
export const fakePlatformStats = factory(PlatformStatsResponse, {
	refine: (v, c) => set(v, c, 'tenants_total', v.tenants_active + v.tenants_suspended)
});

export const fakeImpersonationSession = factory(ImpersonationSessionDto);
export const fakeSearchPersonHit = factory(SearchPersonHit);
export const fakeMemberHit = factory(MemberHitDto);
export const fakePlatformAccess = factory(PlatformAccessDto);
export const fakeGstRate = factory(CompanyGstRateDto);

export const fakeProduct = factory(ProductDto, {
	include: ['manufacturer', 'generic_name', 'composition', 'storage_condition', 'gst_rate_label'],
	hints: { name: ({ record }) => record.product.name },
	refine: both(buckets('stock'), gstLabel, touched)
});

export const fakeBatch = factory(BatchDto, {
	refine: both(unblocked, batchDates, buckets('quantity'), touched)
});
export const fakeMovement = factory(MovementDto);

export const fakeLeadNote = factory(LeadNoteDto);

export const fakeReminder = factory(ReminderDto, {
	include: ['notes'],
	refine: lifecycle({
		state: 'state',
		path: ['pending'],
		stamps: {},
		ends: {
			sent: { at: 'sent_at', after: 'pending' },
			cancelled: { at: 'cancelled_at', reason: 'cancel_reason', after: 'pending' }
		}
	})
});

/**
 * An inbox notice: unread by default; read has `read_at`, dismissed has `dismissed_at` (and no `read_at`), and the
 * source record is named (a test sets `target` to the `{ kind, id }` a link needs).
 */
export const fakeNotification = factory(NotificationDto, {
	include: ['body', 'source_module', 'source_entity_type', 'source_entity_id'],
	refine: lifecycle({
		state: 'state',
		path: ['unread', 'read'],
		stamps: { read: 'read_at' },
		ends: { dismissed: { at: 'dismissed_at', after: 'unread' } }
	})
});

export const fakeTaskCounts = factory(DashboardResponse);

export const fakeWorkItem = factory(WorkItemDto, {
	refine: both(
		overdue,
		lifecycle({
			state: 'state',
			path: ['pending', 'in_progress', 'completed'],
			stamps: { completed: 'completed_at' },
			ends: { cancelled: { at: 'cancelled_at', reason: 'cancellation_reason' } }
		})
	)
});

export const fakeHomeSummary = factory(HomeSummary);
export const fakeBulkChange = factory(BulkChangeResponse);

/** What the company's data misses (`GET /data-completeness`); a test names the fields, the company's gaps and the inbox. */
export const fakeDataCompleteness = factory(DataCompleteness);

/**
 * A row of the Import inbox (ADR 0081): an open row has no outcome; a resolved one names the record it landed and how;
 * a dismissed one says why; only an open row waits for a parent.
 */
const inboxOutcome: Refine<Rec> = (v, c) => {
	if (v.status === 'resolved') {
		set(v, c, 'record_id', c.f.string.uuid());
		set(v, c, 'resolved_state', 'created');
	} else {
		drop(v, c, 'record_id');
		drop(v, c, 'resolved_state');
	}
	if (v.status === 'dismissed') set(v, c, 'dismiss_reason', c.f.helpers.arrayElement(NOTES));
	else drop(v, c, 'dismiss_reason');
	if (v.status !== 'open') drop(v, c, 'waiting_for');
};

export const fakeInboxRow = factory(InboxRow, { include: [], refine: both(inboxOutcome, touched) });

// ── keyset pages ────────────────────────────────────────────────────

export interface Page<T> {
	items: T[];
	has_more: boolean;
	next_cursor?: string;
	[k: string]: unknown;
}

/**
 * One keyset page of `n` items (`make(i)` builds item `i`, 0-based): `has_more` and `next_cursor` agree (a cursor
 * exactly when there is more), unless the caller sets them. `sort` is the list's own answer of the order it used: a
 * list that answers one passes it (`{ sort: 'due:asc' }`); nothing here guesses it for every list.
 */
export function fakePage<T>(
	make: (i: number) => T,
	n = 2,
	overrides: Partial<Page<T>> = {}
): Page<T> {
	const items = overrides.items ?? Array.from({ length: n }, (_, i) => make(i));
	const has_more = overrides.has_more ?? false;
	const page: Page<T> = { ...overrides, items, has_more };
	// Go's cursor is opaque to the web: any stable token stands in for it
	if (!('next_cursor' in overrides)) {
		if (has_more) page.next_cursor = `after-${items.length}`;
		else delete page.next_cursor;
	}
	return page;
}
