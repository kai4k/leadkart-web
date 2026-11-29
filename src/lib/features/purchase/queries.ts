/**
 * TanStack Query hooks for Purchase. Every document has a list (keyset, newest first) and a detail. A write answers the
 * record it changed (written into its detail) or `204` (re-read); a create answers `{ id, number, warnings }`. What a
 * write touches besides its own record is named once, in `touches`: every list, the derived views (ageing, summary,
 * balances) and the details of the documents that carry its figures (a payment lowers a bill and a supplier's balance).
 * Goods in, returns and stock adjustments also move the godown, so they re-read the stock slices too.
 */
import { createQuery, type QueryKey } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import type { Page } from '#lib/api/pagination.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	AdjustBody,
	ChallanReceiptBody,
	Created,
	CreditNoteBody,
	LedgerEntry,
	MaterialBody,
	MaterialMovement,
	OrderBody,
	SupplierBody
} from './schemas';
import {
	billRow,
	challanRow,
	debitNoteRow,
	materialRow,
	orderRow,
	payableRow,
	paymentRow,
	receiptRow,
	supplierRow,
	WARNING_COPY,
	type PurchaseRowVm,
	type PurchaseSection
} from './view-models';

/** The documents of the app, each with its own detail cache. */
export type DocKind =
	| 'supplier'
	| 'material'
	| 'order'
	| 'receipt'
	| 'bill'
	| 'payment'
	| 'debitNote'
	| 'challan';

export const purchaseKeys = {
	all: queryRoots.purchase,
	lists: () => [...purchaseKeys.all, 'list'] as const,
	list: (name: string, filters: Record<string, unknown> = {}) =>
		[...purchaseKeys.lists(), name, filters] as const,
	details: (kind: DocKind) => [...purchaseKeys.all, 'detail', kind] as const,
	detail: (kind: DocKind, id: string) => [...purchaseKeys.details(kind), id] as const,
	derived: () => [...purchaseKeys.all, 'derived'] as const,
	ageing: () => [...purchaseKeys.derived(), 'ageing'] as const,
	summary: () => [...purchaseKeys.derived(), 'summary'] as const,
	balances: () => [...purchaseKeys.derived(), 'balances'] as const,
	itc04: (from: string, to: string) => [...purchaseKeys.derived(), 'itc04', from, to] as const,
	options: (what: 'suppliers' | 'materials') => [...purchaseKeys.all, 'options', what] as const,
	ledger: (id: string) => [...purchaseKeys.all, 'ledger', id] as const,
	movements: (id: string) => [...purchaseKeys.all, 'movements', id] as const
};

/** Which other documents show a figure a write of this kind changes. */
const CARRIED_BY: Readonly<Record<DocKind, readonly DocKind[]>> = {
	supplier: [],
	material: [],
	order: [],
	receipt: ['order', 'material', 'supplier'],
	bill: ['receipt', 'supplier'],
	payment: ['bill', 'supplier'],
	debitNote: ['bill', 'supplier'],
	challan: ['material']
};

/** Every list, the derived views, the options and the details of the documents that carry this write's figures. */
function touches(kind: DocKind): QueryKey[] {
	return [
		purchaseKeys.lists(),
		purchaseKeys.derived(),
		[...purchaseKeys.all, 'options'],
		[...purchaseKeys.all, 'ledger'],
		[...purchaseKeys.all, 'movements'],
		...CARRIED_BY[kind].map((k) => purchaseKeys.details(k))
	];
}

/** A write that moved stock in the godown: the product lists and what is cached under a product (batches, ledger). */
const stockSlices = (): QueryKey[] => [
	sharedKeys.productLists(),
	sharedKeys.products(),
	sharedKeys.batchLedgers()
];

// ── Lists and details ───────────────────────────────────────────────

type Filters = Record<string, string | undefined>;

/**
 * A section's list: the keyset pages of one document, each page's items read as list rows (the pane never knows a
 * document's shape). The filters are read reactively, so a changed filter is a new key.
 */
function rowsList<T>(
	name: string,
	fetchPage: (
		params: { cursor?: string } & Record<string, string | undefined>,
		signal: AbortSignal
	) => Promise<Page<T>>,
	toRow: (item: T) => PurchaseRowVm,
	getFilters: () => Filters = () => ({})
): InfiniteList<PurchaseRowVm> {
	return createInfiniteList<PurchaseRowVm>({
		queryKey: () => purchaseKeys.list(name, getFilters()),
		queryFn: async ({ cursor, signal }) => {
			const page = await fetchPage({ ...getFilters(), cursor }, signal);
			return { ...page, items: page.items.map(toRow) };
		}
	});
}

/** The list of every section, by the name in its path. */
export const sectionRows: Readonly<Record<PurchaseSection, () => InfiniteList<PurchaseRowVm>>> = {
	orders: () => rowsList('orders', api.listOrders, orderRow),
	receipts: () => rowsList('receipts', api.listReceipts, receiptRow),
	bills: () => rowsList('bills', api.listBills, billRow),
	payables: () => rowsList('payables', api.listPayables, payableRow),
	payments: () => rowsList('payments', api.listPayments, paymentRow),
	returns: () => rowsList('debit-notes', api.listDebitNotes, debitNoteRow),
	suppliers: () => rowsList('suppliers', api.listSuppliers, supplierRow),
	materials: () => rowsList('materials', api.listMaterials, materialRow),
	'job-work': () => rowsList('challans', api.listChallans, challanRow)
};

/** One document's detail, keyed by its kind and id. */
function detail<T>(kind: DocKind, get: (id: string, signal: AbortSignal) => Promise<T>) {
	return (getId: () => string) =>
		createQuery(() => {
			const id = getId();
			return {
				queryKey: purchaseKeys.detail(kind, id),
				queryFn: ({ signal }: { signal: AbortSignal }) => get(id, signal),
				enabled: Boolean(id)
			};
		});
}

export const supplierQuery = detail('supplier', api.getSupplier);
export const materialQuery = detail('material', api.getMaterial);
export const orderQuery = detail('order', api.getOrder);
export const receiptQuery = detail('receipt', api.getReceipt);
export const billQuery = detail('bill', api.getBill);
export const paymentQuery = detail('payment', api.getPayment);
export const debitNoteQuery = detail('debitNote', api.getDebitNote);
export const challanQuery = detail('challan', api.getChallan);

/**
 * What a form offers from one supplier: its open purchase orders, the receipts not yet billed, the bills still owing, all
 * its bills. One read each (a supplier has few at a time), only while a supplier is chosen.
 */
function ofSupplier<T>(
	name: string,
	fetchPage: (
		params: { supplier_id: string } & Record<string, string | undefined>,
		signal: AbortSignal
	) => Promise<{ items: T[] }>,
	extra: Record<string, string> = {}
) {
	return (getSupplier: () => string, enabled: () => boolean = () => true) =>
		createQuery(() => {
			const supplier = getSupplier();
			return {
				queryKey: purchaseKeys.list(name, { supplier, ...extra }),
				queryFn: async ({ signal }: { signal: AbortSignal }) =>
					(await fetchPage({ supplier_id: supplier, page_size: '100', ...extra }, signal)).items,
				enabled: enabled() && Boolean(supplier)
			};
		});
}

const numeric = (p: Record<string, string | undefined>) => ({
	...p,
	page_size: p.page_size ? Number(p.page_size) : undefined
});
export const awaitingOrdersQuery = ofSupplier(
	'of-supplier-orders',
	(p, s) => api.listOrders(numeric(p), s),
	{ view: 'awaiting' }
);
export const unbilledReceiptsQuery = ofSupplier(
	'of-supplier-receipts',
	(p, s) => api.listReceipts(numeric(p), s),
	{ to_bill: 'true' }
);
export const owingBillsQuery = ofSupplier('of-supplier-payables', (p, s) =>
	api.listPayables(numeric(p), s)
);
export const billsOfSupplierQuery = ofSupplier('of-supplier-bills', (p, s) =>
	api.listBills(numeric(p), s)
);

/** The ledger of a supplier (bills, payments, returns), newest first. */
export const supplierLedger = (getId: () => string): InfiniteList<LedgerEntry> =>
	createInfiniteList({
		queryKey: () => purchaseKeys.ledger(getId()),
		queryFn: ({ cursor, signal }) => api.listSupplierLedger(getId(), { cursor }, signal)
	});

/** The stock movements of a packing material, newest first. */
export const materialMovements = (getId: () => string): InfiniteList<MaterialMovement> =>
	createInfiniteList({
		queryKey: () => purchaseKeys.movements(getId()),
		queryFn: ({ cursor, signal }) => api.listMaterialMovements(getId(), { cursor }, signal)
	});

export const ageingQuery = (enabled: () => boolean = () => true) =>
	createQuery(() => ({
		queryKey: purchaseKeys.ageing(),
		queryFn: ({ signal }) => api.payablesAgeing(signal),
		enabled: enabled()
	}));

export const balancesQuery = () =>
	createQuery(() => ({
		queryKey: purchaseKeys.balances(),
		queryFn: ({ signal }) => api.jobWorkBalances(signal)
	}));

export const supplierOptionsQuery = (enabled: () => boolean = () => true) =>
	createQuery(() => ({
		queryKey: purchaseKeys.options('suppliers'),
		queryFn: ({ signal }) => api.supplierOptions(signal),
		enabled: enabled(),
		staleTime: 30_000
	}));

export const materialOptionsQuery = (enabled: () => boolean = () => true) =>
	createQuery(() => ({
		queryKey: purchaseKeys.options('materials'),
		queryFn: ({ signal }) => api.materialOptions(signal),
		enabled: enabled(),
		staleTime: 30_000
	}));

/** The ITC-04 return of a period, read when the person asks for it. */
export const itc04Query = (getRange: () => { from: string; to: string } | null) =>
	createQuery(() => {
		const r = getRange();
		return {
			queryKey: purchaseKeys.itc04(r?.from ?? '', r?.to ?? ''),
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				api.itc04(r?.from ?? '', r?.to ?? '', signal),
			enabled: r !== null
		};
	});

/** The ITC-04 return of a period as the CSV file Go makes (the tables 4 and 5A), for the person to save. */
export const downloadItc04 = (from: string, to: string): Promise<Blob> => api.itc04Csv(from, to);

// ── Writes ──────────────────────────────────────────────────────────

/** A create: the answer is `{ id, number, warnings }`, so the lists and what carries its figures are re-read. */
function creating<V>(
	kind: DocKind,
	fn: (vars: V) => Promise<Created | null>,
	successToast: (created: Created | null) => string,
	moves: 'stock' | 'none' = 'none'
) {
	return createResourceMutation({
		fn,
		invalidate: () => [...touches(kind), ...(moves === 'stock' ? stockSlices() : [])],
		// a warning from Go (cash over the day's limit, stock too near expiry) is said with the success: the record is saved
		successToast: (_v, created) =>
			[successToast(created), ...(created?.warnings ?? []).map((w) => WARNING_COPY[w] ?? '')]
				.filter(Boolean)
				.join('. '),
		successToastVariant: (_v, created) => (created?.warnings?.length ? 'warning' : 'success'),
		inlineErrors: true
	});
}

/** A change to one document: its detail takes the answer (re-read on a 204). */
function changing<V extends { id: string }>(
	kind: DocKind,
	fn: (vars: V) => Promise<unknown>,
	successToast: string,
	moves: 'stock' | 'none' = 'none'
) {
	return createResourceMutation({
		fn,
		writes: (v: V, doc) => [[purchaseKeys.detail(kind, v.id), doc]],
		invalidate: () => [...touches(kind), ...(moves === 'stock' ? stockSlices() : [])],
		successToast,
		inlineErrors: true
	});
}

const named = (what: string) => (c: Created | null) =>
	c?.number ? `${what} ${c.number} saved` : `${what} saved`;

export const createSupplierMutation = () =>
	creating('supplier', api.createSupplier, named('Supplier'));
export const updateSupplierMutation = () =>
	changing(
		'supplier',
		({ id, body }: { id: string; body: SupplierBody }) => api.updateSupplier(id, body),
		'Supplier saved'
	);
export const setSupplierActiveMutation = () =>
	changing(
		'supplier',
		({ id, active }: { id: string; active: boolean }) =>
			active ? api.reactivateSupplier(id) : api.deactivateSupplier(id),
		'Supplier updated'
	);

export const createMaterialMutation = () =>
	creating('material', api.createMaterial, named('Packing material'));
export const updateMaterialMutation = () =>
	changing(
		'material',
		({ id, body }: { id: string; body: MaterialBody }) => api.updateMaterial(id, body),
		'Packing material saved'
	);
export const setMaterialActiveMutation = () =>
	changing(
		'material',
		({ id, active }: { id: string; active: boolean }) =>
			active ? api.reactivateMaterial(id) : api.deactivateMaterial(id),
		'Packing material updated'
	);
export const adjustMaterialMutation = () =>
	changing(
		'material',
		({ id, body }: { id: string; body: AdjustBody }) => api.adjustMaterial(id, body),
		'Stock adjusted'
	);

export const createOrderMutation = () =>
	creating('order', api.createOrder, named('Purchase order'));
export const editOrderMutation = () =>
	changing(
		'order',
		({ id, body }: { id: string; body: OrderBody }) => api.editOrder(id, body),
		'Purchase order saved'
	);
export const placeOrderMutation = () =>
	changing('order', (v: { id: string }) => api.placeOrder(v.id), 'Purchase order placed');
export const cancelOrderMutation = () =>
	changing(
		'order',
		({ id, reason }: { id: string; reason: string }) => api.cancelOrder(id, reason),
		'Purchase order cancelled'
	);
export const shortCloseOrderMutation = () =>
	changing(
		'order',
		({ id, reason }: { id: string; reason: string }) => api.shortCloseOrder(id, reason),
		'Purchase order closed short'
	);

export const postReceiptMutation = () =>
	creating('receipt', api.postReceipt, named('Goods in'), 'stock');
export const postBillMutation = () => creating('bill', api.postBill, named('Bill'));
export const acceptVarianceMutation = () =>
	changing('bill', (v: { id: string }) => api.acceptVariance(v.id), 'Rate difference accepted');
export const recordPaymentMutation = () => creating('payment', api.recordPayment, named('Payment'));
export const issueDebitNoteMutation = () =>
	creating('debitNote', api.issueDebitNote, named('Return'), 'stock');
export const recordCreditNoteMutation = () =>
	changing(
		'debitNote',
		({ id, body }: { id: string; body: CreditNoteBody }) => api.recordCreditNote(id, body),
		'Credit note recorded'
	);
export const sendChallanMutation = () => creating('challan', api.sendChallan, named('Challan'));
export const receiveChallanMutation = () =>
	changing(
		'challan',
		({ id, body }: { id: string; body: ChallanReceiptBody }) => api.receiveChallan(id, body),
		'Job-work receipt recorded'
	);
