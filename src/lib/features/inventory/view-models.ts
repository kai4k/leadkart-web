/**
 * Pure transforms for the Stock screens: Go's product, batch and movement into what is drawn, the app's views into
 * Go's list filters, and form values into Go's requests. No async, no DOM, no stores. Money is integer paise on the
 * wire and in the DTOs; a form takes rupees (`#lib/utils/money`).
 *
 * The web decides only what to OFFER (a status, the movements a batch may take); Go decides every write and answers
 * 409 (`insufficient_stock`, `batch_expired`) when the screen was stale.
 */
import { missingOptions } from '#lib/components/feedback/missing-options.ts';
import { BATCH_WORDS, PRODUCT_WORDS } from '#lib/components/feedback/stock-words.ts';
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { businessDay, businessInstant } from '#lib/utils/business-time.ts';
import { formatBps, formatCount, formatDate, formatMoney } from '#lib/utils/format.ts';
import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
import { SEARCH_MAX } from '#lib/utils/search-text.ts';
import { parseExpiryMonth } from '#lib/utils/expiry-month.ts';
import { attributedTo } from '#lib/utils/attribution.ts';
import type {
	AddBatchBody,
	AddBatchForm,
	Batch,
	CorrectBatchBody,
	CorrectBatchForm,
	CorrectProductBody,
	CorrectProductForm,
	CreateProductBody,
	CreateProductForm,
	FillBatchBody,
	FillBatchForm,
	ListProductsParams,
	LogMovementBody,
	StockChangeBody,
	LogMovementForm,
	LoggableMovement,
	Movement,
	MovementType,
	Product,
	UpdateProductBody,
	UpdateProductForm,
	ProductMissingFilter
} from './schemas';
import { EXPIRING_SOON_DAYS, type StockView } from './views';

// ── Views and the list query ────────────────────────────────────────

/** What each view says when it holds no medicine (a new view is a new entry, not another branch). */
export const STOCK_EMPTY: Readonly<Record<StockView, { title: string; description: string }>> = {
	medicines: {
		title: 'No medicines yet',
		description: 'Add what you sell to start tracking its stock.'
	},
	low: {
		title: 'Nothing is running low',
		description: 'Every medicine is above its reorder level.'
	},
	expiring: {
		title: 'Nothing is expiring soon',
		description: `No batch reaches its last sale day in the next ${EXPIRING_SOON_DAYS} days.`
	},
	held: { title: 'Nothing is held back', description: 'No medicine has stock set apart.' },
	inactive: {
		title: 'No inactive medicines',
		description: 'A medicine you make inactive is kept here.'
	}
};

/** A filter that matches nothing says so, whatever the view. */
export const STOCK_NO_MATCH = {
	title: 'No medicine matches',
	description: 'Try a different search or filter.'
};

/**
 * What the URL holds for the products list (every value a string). The search is not here: what someone typed (a
 * medicine's name) never goes into the address bar, so it is page state, passed to `productListParams` on its own.
 */
export type ProductUrlFilters = {
	category?: string[];
	dosage_form?: string[];
	manufacturer?: string[];
	/** schedule class and GST rate ids */
	schedule?: string[];
	gst_rate?: string[];
	hsn?: string;
	out_of_stock?: string;
	quarantined?: string;
	own_brand?: string;
	expiring_within_days?: string;
	/** a gap an import left (a "Complete your data" line opens the list on it) */
	missing?: string;
};

/** The gaps the products list filters on, with the words of each ("No HSN", "A batch with no MRP"). */
export const PRODUCT_MISSING_FILTERS: ReadonlyArray<{
	value: ProductMissingFilter;
	label: string;
}> = [
	...missingOptions(PRODUCT_WORDS),
	...missingOptions(BATCH_WORDS, 'batch.', 'A batch with no')
];
/** A gap the products list filters on (Go refuses any other). */
export const isProductMissingFilter = (value: string): value is ProductMissingFilter =>
	PRODUCT_MISSING_FILTERS.some((m) => m.value === value);

/** A text Go reads: no NUL (Go's 400 `invalid_query`) and no longer than the field it filters on. */
export const goText =
	(max: number) =>
	(value: string): boolean =>
		!value.includes('\u0000') && [...value].length <= max;

const present = (text: string | undefined): string | undefined => text?.trim() || undefined;
const searchable = goText(SEARCH_MAX);

/** The repeatable filters, each a list of values Go matches any of. */
const LIST_FILTERS = ['category', 'dosage_form', 'manufacturer', 'schedule', 'gst_rate'] as const;

/**
 * The Go list query of a view: the filters the person chose, then the view's own status and stock filters (a view
 * wins over the URL), the text typed in the search box (page state; a text Go would refuse is not sent) and the sort.
 */
export function productListParams(
	view: StockView,
	filters: ProductUrlFilters,
	typed = '',
	sort?: string
): ListProductsParams {
	const params: ListProductsParams = { status: view === 'inactive' ? 'inactive' : 'active' };
	for (const key of LIST_FILTERS) {
		const values = (filters[key] ?? []).map((v) => v.trim()).filter(Boolean);
		if (values.length > 0) params[key] = values;
	}
	const search = searchable(typed) ? present(typed) : undefined;
	const hsn = present(filters.hsn);
	const days = present(filters.expiring_within_days);
	if (search) params.search = search;
	if (hsn) params.hsn = hsn;
	if (filters.out_of_stock === 'true') params.out_of_stock = true;
	if (filters.quarantined === 'true') params.quarantined = true;
	if (filters.own_brand === 'true') params.own_brand = true;
	// 0 is a filter Go takes (it expires today or has expired), so only an empty value is unset
	if (days && Number.isFinite(Number(days))) params.expiring_within_days = Number(days);
	if (filters.missing && isProductMissingFilter(filters.missing)) params.missing = filters.missing;
	if (view === 'low') params.low_stock = true;
	if (view === 'expiring') params.expiring_within_days = EXPIRING_SOON_DAYS;
	if (view === 'held') params.quarantined = true;
	if (sort) params.sort = sort;
	return params;
}

// ── Days ────────────────────────────────────────────────────────────

const MS_PER_DAY = 86_400_000;
const utcDay = (day: string): number => {
	const [y, m, d] = day.split('-').map(Number);
	return Date.UTC(y, m - 1, d);
};

/** Whole calendar days from `from` to `to` (both `YYYY-MM-DD`); negative when `to` is earlier. */
export const daysBetween = (from: string, to: string): number =>
	Math.round((utcDay(to) - utcDay(from)) / MS_PER_DAY);

// ── Products ────────────────────────────────────────────────────────

export interface ProductStatusVm {
	label: string;
	variant: BadgeVariant;
}

/**
 * The one state a product is shown in: inactive, out of stock, running low (below its reorder level), expiring soon
 * (its earliest expiry, as India's calendar day, within its own alert threshold). `knownExpiring`: Go already listed it
 * as expiring (the expiring view), so it never reads "In stock" there.
 */
export function productStatus(p: Product, now: Date, knownExpiring = false): ProductStatusVm {
	if (!p.is_active) return { label: 'Inactive', variant: 'neutral' };
	if (p.stock_on_hand === 0) return { label: 'Out of stock', variant: 'danger' };
	// Go: a reorder level of 0 is never low on stock
	if (p.reorder_level > 0 && p.stock_on_hand < p.reorder_level)
		return { label: 'Running low', variant: 'danger' };
	if (
		knownExpiring ||
		(p.earliest_expiry &&
			daysBetween(businessDay(now), businessDay(new Date(p.earliest_expiry))) <=
				p.expiry_alert_threshold_days)
	)
		return { label: 'Expiring soon', variant: 'warning' };
	return { label: 'In stock', variant: 'success' };
}

export interface ProductRowVm {
	id: string;
	title: string;
	sub: string;
	onHand: string;
	statusLabel: string;
	statusVariant: BadgeVariant;
}

export function productRow(p: Product, now: Date, view?: StockView): ProductRowVm {
	const status = productStatus(p, now, view === 'expiring');
	return {
		id: p.id,
		title: p.name,
		sub: productMeta(p),
		onHand: formatCount(p.stock_on_hand),
		statusLabel: status.label,
		statusVariant: status.variant
	};
}

/** The medicine's one meta line: SKU, dosage form and pack, leaving out what an import left missing. */
export const productMeta = (p: Product): string =>
	[p.sku, p.dosage_form, p.pack_size].filter(Boolean).join(' · ');

export interface ProductFact {
	label: string;
	value: string | null;
	mono?: boolean;
	span?: 2;
	multiline?: boolean;
}

/**
 * What is fixed about a medicine, for its detail pane. The fields an import may leave missing (HSN, GST rate) are
 * always listed, with no value when missing (drawn "—", never blank); an optional fact nobody gave is left out.
 */
export function productFacts(p: Product): ProductFact[] {
	const always: ProductFact[] = [
		{ label: 'HSN code', value: p.hsn_code, mono: true },
		{
			label: 'GST rate',
			value: p.gst_rate_label ?? (p.gst_rate_bps === null ? null : formatBps(p.gst_rate_bps))
		}
	];
	const optional: ProductFact[] = [
		{ label: 'Category', value: p.product_category },
		{ label: 'Drug schedule', value: p.drug_schedule_label ?? null },
		{ label: 'Manufacturer', value: p.manufacturer ?? null },
		{ label: 'Own brand', value: p.own_brand === null ? null : p.own_brand ? 'Yes' : 'No' },
		{ label: 'Generic name', value: p.generic_name ?? null },
		{ label: 'Composition', value: p.composition ?? null, span: 2, multiline: true },
		{ label: 'Storage', value: p.storage_condition ?? null, span: 2 },
		{
			label: 'Sale rate per pack',
			value: p.default_sale_rate_paise > 0 ? formatMoney(p.default_sale_rate_paise) : null
		},
		{ label: 'Reorder level', value: p.reorder_level > 0 ? String(p.reorder_level) : null },
		{ label: 'Expiry alert', value: `${p.expiry_alert_threshold_days} days before` },
		{ label: 'Earliest expiry', value: p.earliest_expiry ? formatDate(p.earliest_expiry) : null }
	];
	return [...always, ...optional.filter((f) => f.value)];
}

export interface StockFigure {
	key: string;
	label: string;
	value: string;
}

/** The stock of a product as Go totals it over its batches. */
export function stockFigures(p: Product): StockFigure[] {
	return [
		{ key: 'on_hand', label: 'On hand', value: formatCount(p.stock_on_hand) },
		{ key: 'reserved', label: 'Reserved for orders', value: formatCount(p.stock_reserved) },
		{ key: 'available', label: 'Available to sell', value: formatCount(p.stock_available) },
		{ key: 'quarantined', label: 'Held back', value: formatCount(p.stock_quarantined) },
		{ key: 'unsellable', label: 'Past its last sale day', value: formatCount(p.stock_unsellable) }
	];
}

// ── Batches (FEFO) ──────────────────────────────────────────────────

/** The one state a batch is shown in: expired, past its last sale day, held back, close to its last sale day, sellable. */
export function batchStatus(
	b: Batch,
	now: Date,
	thresholdDays: number = EXPIRING_SOON_DAYS
): ProductStatusVm {
	if (b.blocked) return { label: 'Blocked', variant: 'danger' };
	if (b.past_printed_expiry) return { label: 'Expired', variant: 'danger' };
	// a batch an import left without an expiry has no last sale day and is not sellable (Go 5q)
	if (!b.sellable || !b.last_sellable_day) return { label: 'Not sellable', variant: 'warning' };
	if (b.quantity_quarantined > 0) return { label: 'Held back', variant: 'warning' };
	const days = daysBetween(businessDay(now), b.last_sellable_day);
	if (days <= thresholdDays) {
		const label =
			days <= 0 ? 'Sell today' : days === 1 ? 'Sell by tomorrow' : `Sell within ${days} days`;
		return { label, variant: 'warning' };
	}
	return { label: 'Sellable', variant: 'success' };
}

// ── Moving stock ────────────────────────────────────────────────────

const MOVEMENT: Readonly<Record<MovementType, { label: string; variant: BadgeVariant }>> = {
	inbound: { label: 'Stock in', variant: 'success' },
	outbound: { label: 'Stock out', variant: 'info' },
	adjustment: { label: 'Adjusted', variant: 'neutral' },
	reservation: { label: 'Held for an order', variant: 'info' },
	release: { label: 'Released from an order', variant: 'neutral' },
	quarantine: { label: 'Held back', variant: 'warning' },
	release_quarantine: { label: 'Released', variant: 'success' },
	write_off: { label: 'Written off', variant: 'danger' },
	return_to_maker: { label: 'Returned to maker', variant: 'neutral' },
	purchase_reversal: { label: 'Goods receipt cancelled', variant: 'neutral' },
	rebatch_out: { label: 'Moved to another batch', variant: 'neutral' },
	rebatch_in: { label: 'Moved from another batch', variant: 'neutral' },
	customer_return: { label: 'Returned by a customer', variant: 'success' },
	customer_return_quarantine: { label: 'Returned, held back', variant: 'warning' },
	maker_return_reversal: { label: 'Return cancelled', variant: 'neutral' },
	customer_return_reversal: { label: 'Customer return cancelled', variant: 'neutral' },
	customer_return_quarantine_reversal: { label: 'Held-back return cancelled', variant: 'neutral' },
	reversal: { label: 'Reversed', variant: 'neutral' }
};

/** Every movement type as a filter option, in the order of the table above. */
export const MOVEMENT_OPTIONS = Object.entries(MOVEMENT).map(([value, { label }]) => ({
	value,
	label
}));

/** What a person calls each movement they may log by hand. */
const ACTION_LABEL: Readonly<Record<LoggableMovement, string>> = {
	inbound: 'Stock in',
	outbound: 'Stock out',
	adjustment: 'Correct the count',
	quarantine: 'Hold back',
	release_quarantine: 'Release held stock',
	write_off: 'Write off',
	rebatch: 'Move to another batch'
};

export interface MovementOption {
	value: LoggableMovement;
	label: string;
	/** the most this batch can take for it; absent = no limit (stock in) */
	max?: number;
}

/**
 * The movements this batch may take now, in the order a person reads them. Stock in and release need a batch that is
 * not past its printed expiry (Go: `batch_expired`); stock out and hold back need free stock; release and write-off
 * need held stock; a blocked batch is not released. Go still decides.
 */
export function movementOptions(b: Batch): MovementOption[] {
	const live = !b.past_printed_expiry;
	const free = b.quantity_available;
	const held = b.quantity_quarantined;
	const offered: Array<[LoggableMovement, boolean, number | undefined]> = [
		['inbound', live, undefined],
		['outbound', live && free > 0, free],
		['adjustment', live || free > 0, undefined],
		['quarantine', free > 0, free],
		['release_quarantine', live && !b.blocked && held > 0, held],
		['write_off', held > 0, held],
		// a wrongly recorded batch is corrected whatever its printed date
		['rebatch', free > 0, free]
	];
	return offered
		.filter(([, allowed]) => allowed)
		.map(([value, , max]) => ({ value, label: ACTION_LABEL[value], max }));
}

// ── The ledger ──────────────────────────────────────────────────────

const OUTFLOW: ReadonlySet<MovementType> = new Set([
	'outbound',
	'write_off',
	'return_to_maker',
	'purchase_reversal',
	'rebatch_out',
	'customer_return_reversal'
]);
const INFLOW: ReadonlySet<MovementType> = new Set(['inbound', 'rebatch_in', 'customer_return']);
const MINUS = '−';

/** A ledger line's type in words; one this build does not know yet is shown as Go sends it. */
export const movementLabel = (type: string): string =>
	MOVEMENT[type as MovementType]?.label ?? type;

export interface MovementLineVm {
	id: string;
	/** the number of the line's batch, on the product-wide ledger (a batch's own ledger does not say) */
	batchNumber?: string;
	label: string;
	variant: BadgeVariant;
	/** "+1,240" in, "−300" out, a bare number for stock set apart or held for an order */
	change: string;
	after: string;
	by: string;
	reason: string;
	at: string;
	reference?: string;
}

/** One ledger line. The sign comes from the movement's kind, not from the sign Go stores. */
export function movementLine(
	m: Movement & { batch_number?: string },
	nameOf: (membershipId: string) => string
): MovementLineVm {
	const size = formatCount(Math.abs(m.quantity));
	const change = INFLOW.has(m.type)
		? `+${size}`
		: OUTFLOW.has(m.type)
			? `${MINUS}${size}`
			: m.type === 'adjustment'
				? `${m.direction === 'down' ? MINUS : '+'}${size}`
				: // a reversal row is signed: it moves the stock back whichever way the original took it
					m.type === 'reversal'
					? `${m.quantity < 0 ? MINUS : '+'}${size}`
					: size;
	return {
		id: m.id,
		batchNumber: m.batch_number,
		label: MOVEMENT[m.type].label,
		variant: MOVEMENT[m.type].variant,
		change,
		after: formatCount(m.quantity_on_hand_after),
		// an opening stock LeadKart staff imported names no member (Go: `operator_person_id`, never shown to the company)
		by: attributedTo(
			{ bySupport: !m.actor_membership_id, membershipId: m.actor_membership_id },
			nameOf
		),
		reason: m.reason,
		at: m.occurred_at,
		reference: m.source_reference
	};
}

// ── Forms to Go requests ────────────────────────────────────────────

const ownBrand = (said: CreateProductForm['own_brand']) =>
	said ? { own_brand: said === 'yes' } : {};

/** A new product. A blank optional text is absent; the rate typed in rupees is sent in paise. */
export function createProductBody(v: CreateProductForm): CreateProductBody {
	return {
		sku: v.sku,
		name: v.name,
		dosage_form: v.dosage_form,
		pack_size: v.pack_size,
		hsn_code: v.hsn_code,
		gst_rate_id: v.gst_rate_id,
		...(v.manufacturer && { manufacturer: v.manufacturer }),
		...(v.generic_name && { generic_name: v.generic_name }),
		...(v.composition && { composition: v.composition }),
		...(v.storage_condition && { storage_condition: v.storage_condition }),
		...(v.default_sale_rupees !== undefined && {
			default_sale_rate_paise: rupeesToPaise(v.default_sale_rupees)
		}),
		...(v.drug_schedule && { drug_schedule: v.drug_schedule }),
		...(v.product_category && { product_category: v.product_category }),
		...ownBrand(v.own_brand),
		reorder_level: v.reorder_level,
		expiry_alert_threshold_days: v.expiry_alert_threshold_days,
		// fill-only: what an import left missing is sent once filled; a blank one is not sent (Go never clears it)
		...(v.dosage_form && { dosage_form: v.dosage_form }),
		...(v.pack_size && { pack_size: v.pack_size }),
		...(v.hsn_code && { hsn_code: v.hsn_code })
	};
}

/**
 * An edit sends every editable field (a supplied-key patch): a cleared text goes as a blank string, which Go
 * stores as cleared (a JSON null cannot be told from "left alone").
 */
export function updateProductBody(v: UpdateProductForm): UpdateProductBody {
	return {
		name: v.name,
		gst_rate_id: v.gst_rate_id,
		manufacturer: v.manufacturer,
		generic_name: v.generic_name,
		composition: v.composition,
		storage_condition: v.storage_condition,
		...(v.default_sale_rupees !== undefined && {
			default_sale_rate_paise: rupeesToPaise(v.default_sale_rupees)
		}),
		drug_schedule: v.drug_schedule,
		product_category: v.product_category,
		...ownBrand(v.own_brand),
		reorder_level: v.reorder_level,
		expiry_alert_threshold_days: v.expiry_alert_threshold_days,
		// fill-only: what an import left missing is sent once filled; a blank one is not sent (Go never clears it)
		...(v.dosage_form && { dosage_form: v.dosage_form }),
		...(v.pack_size && { pack_size: v.pack_size }),
		...(v.hsn_code && { hsn_code: v.hsn_code })
	};
}

/** The batch Go takes: the manufacture day as the start of that day in India, the printed month as `YYYY-MM`. */
export function addBatchBody(v: AddBatchForm): AddBatchBody {
	return {
		batch_number: v.batch_number,
		manufacture_date: businessInstant(v.manufacture_date, '00:00'),
		expiry_month: parseExpiryMonth(v.expiry_month) ?? v.expiry_month,
		manufacturer_name: v.manufacturer_name,
		manufacturing_licence_number: v.manufacturing_licence_number,
		mrp_paise: rupeesToPaise(v.mrp_rupees),
		purchase_price_paise: rupeesToPaise(v.purchase_rupees),
		...(v.initial_quantity !== undefined && { initial_quantity: v.initial_quantity })
	};
}

/**
 * A batch by name: its number; one an import landed without a number by the workbook row it came from (its source key),
 * as Go names it (lane LN, BFF 5ac) until the number is filled in.
 */
export const batchName = (b: { batch_number: string | null; source_key?: string | null }): string =>
	b.batch_number ?? b.source_key ?? 'without a number';

/**
 * Whether the fill form has anything to ask: an opening stock that was no whole count is not filled there, it is counted
 * in with a stock change (`opening_stock`, lane LN), so a batch whose only gap it is offers the change instead.
 */
export const batchFillable = (b: Pick<Batch, 'missing_fields'>): boolean =>
	b.missing_fields.some((gap) => gap.field !== 'opening_stock');

/** Which of a batch's fields its fill form asks for: the ones it has no value for. */
export function batchAsks(b: Batch) {
	return {
		batch_number: b.batch_number === null,
		expiry: b.expiry_month === null,
		manufacture_date: b.manufacture_date === null,
		manufacturer_name: !b.manufacturer_name,
		manufacturing_licence_number: !b.manufacturing_licence_number,
		mrp: b.mrp_paise === null,
		// Go leaves the price out for a caller who may not read purchase bills, so only the gap says it is unset
		purchase_price: b.missing_fields.some((gap) => gap.field === 'purchase_price')
	};
}

/** What a fill sends: only what was filled in (Go never clears a field). */
export function fillBatchBody(v: FillBatchForm): FillBatchBody {
	const expiry = v.expiry_month ? parseExpiryMonth(v.expiry_month) : undefined;
	return {
		...(v.batch_number && { batch_number: v.batch_number }),
		...(expiry && { expiry }),
		...(v.manufacture_date && { manufacture_date: businessInstant(v.manufacture_date, '00:00') }),
		...(v.manufacturer_name && { manufacturer_name: v.manufacturer_name }),
		...(v.manufacturing_licence_number && {
			manufacturing_licence_number: v.manufacturing_licence_number
		}),
		...(v.mrp_rupees !== undefined && { mrp_paise: rupeesToPaise(v.mrp_rupees) }),
		...(v.purchase_rupees !== undefined && {
			purchase_price_paise: rupeesToPaise(v.purchase_rupees)
		})
	};
}

// ── Corrections ─────────────────────────────────────────────────────

/** What a correction sends: the reason, and each member the person changed (a blanked one never gets here). */
const changed = <F extends object>(initial: F, values: F, key: keyof F): boolean =>
	values[key] !== initial[key] && values[key] !== '' && values[key] !== undefined;

/** A batch is corrected only before its first use (`committed`, BFF 5bs); Go decides again on the write. */
export const batchCorrectable = (b: Pick<Batch, 'committed'>): boolean => !b.committed;

/** The form as the batch is printed; a member the batch has no value for stays blank and is not asked. */
export function batchCorrectionInitial(b: Batch): CorrectBatchForm {
	const [year, month] = b.expiry_month?.split('-') ?? [];
	return {
		reason: '',
		batch_number: b.batch_number ?? '',
		expiry_month: year ? `${month}/${year}` : '',
		manufacture_date: b.manufacture_date ? businessDay(new Date(b.manufacture_date)) : '',
		manufacturer_name: b.manufacturer_name ?? '',
		manufacturing_licence_number: b.manufacturing_licence_number ?? '',
		mrp_rupees: b.mrp_paise === null ? undefined : paiseToRupees(b.mrp_paise)
	};
}

export function batchCorrectionBody(
	initial: CorrectBatchForm,
	v: CorrectBatchForm
): CorrectBatchBody {
	const has = (key: keyof CorrectBatchForm) => changed(initial, v, key);
	const expiry = has('expiry_month') ? parseExpiryMonth(v.expiry_month) : undefined;
	return {
		reason: v.reason,
		...(has('batch_number') && { batch_number: v.batch_number }),
		...(expiry && { expiry }),
		...(has('manufacture_date') && {
			manufacture_date: businessInstant(v.manufacture_date, '00:00')
		}),
		...(has('manufacturer_name') && { manufacturer_name: v.manufacturer_name }),
		...(has('manufacturing_licence_number') && {
			manufacturing_licence_number: v.manufacturing_licence_number
		}),
		...(has('mrp_rupees') &&
			v.mrp_rupees !== undefined && { mrp_paise: rupeesToPaise(v.mrp_rupees) })
	};
}

/** A medicine has something to correct once it holds an HSN code, a pack size or a dosage form. */
export const productCorrectable = (
	p: Pick<Product, 'hsn_code' | 'pack_size' | 'dosage_form'>
): boolean => Boolean(p.hsn_code || p.pack_size || p.dosage_form);

export function productCorrectionInitial(p: Product): CorrectProductForm {
	return {
		reason: '',
		hsn_code: p.hsn_code ?? '',
		pack_size: p.pack_size ?? '',
		dosage_form: p.dosage_form ?? ''
	};
}

export function productCorrectionBody(
	initial: CorrectProductForm,
	v: CorrectProductForm
): CorrectProductBody {
	const has = (key: keyof CorrectProductForm) => changed(initial, v, key);
	return {
		reason: v.reason,
		...(has('hsn_code') && { hsn_code: v.hsn_code }),
		...(has('pack_size') && { pack_size: v.pack_size }),
		...(has('dosage_form') && { dosage_form: v.dosage_form })
	};
}

const NO_GST_RATE = 'No GST rate yet: set it in Stock to sell it';

/**
 * The product typeahead's options: a product by name, then its SKU and pack, and (a SELLING document asks for it) its
 * default sale rate. A buying document leaves the sale rate out.
 */
export function productOptions(
	products: readonly Product[],
	{ saleRate = false }: { saleRate?: boolean } = {}
): { value: string; label: string; description: string }[] {
	return products.map((p) => ({
		value: p.id,
		label: p.name,
		description: [
			p.sku,
			p.pack_size,
			...(saleRate ? [formatMoney(p.default_sale_rate_paise)] : []),
			// a medicine an import left without a GST rate is never quoted (Go: `missing_field`, never priced at 0%)
			saleRate && p.gst_rate_bps === null ? NO_GST_RATE : null
		]
			.filter(Boolean)
			.join(' · ')
	}));
}

const ASKED: ReadonlySet<string> = new Set<StockChangeBody['type']>([
	'inbound',
	'outbound',
	'write_off',
	'adjustment',
	'rebatch'
]);

/** Whatever changes the count or moves units is asked for, not logged: a second person decides it (Go: `approval_required`). */
export const needsApproval = (type: string): type is StockChangeBody['type'] => ASKED.has(type);

export function stockChangeBody(
	batchId: string,
	type: StockChangeBody['type'],
	v: LogMovementForm
): StockChangeBody {
	return {
		batch_id: batchId,
		type,
		...(type === 'adjustment' && { direction: v.direction }),
		...(type === 'rebatch' && { target_batch_id: v.target_batch_id }),
		quantity: v.quantity,
		reason: v.reason
	};
}

/** The body of a movement logged directly: every kind `needsApproval` does not claim. */
export function logMovementBody(v: LogMovementForm): LogMovementBody {
	return {
		type: v.type as LogMovementBody['type'],
		quantity: v.quantity,
		reason: v.reason,
		...(v.source_reference && { source_reference: v.source_reference })
	};
}
