/**
 * TanStack Query hooks for Purchase. Every document has a list (keyset, newest first) and a detail. A write answers the
 * record it changed (written into its detail) or `204` (re-read); a create answers `{ id, number, warnings }`. What a
 * write touches besides its own record is named once, in `touches`: every list, the derived views (ageing, summary,
 * balances) and the details of the documents that carry its figures (a payment lowers a bill and a supplier's balance).
 * Goods in and returns are sagas (X4E-5): the press answers Pending, the open detail is read again until Inventory
 * answers, and the settle re-reads the godown with what the outcome moved (the order or the bill, the lists).
 */
import type { Operation } from '#lib/api/impersonation-offered-actions.ts';
import { createQuery, skipToken, type QueryClient, type QueryKey } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import { fetchEveryPage, MAX_PAGE_SIZE, type Page } from '#lib/api/pagination.ts';
import { getExport, type ExportJob } from '#lib/api/export-jobs.ts';
import { createSettlingQuery } from '#lib/api/settling.ts';
import { creditKey } from '#lib/features/credit/index.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import { plural } from '#lib/utils/format.ts';
import { EXPORT_ACCESS, type AccessRule } from '#lib/config/nav.ts';
import * as api from './api';
import { orderEach, type SupplierOrder } from './bulk-reorder';
import type {
	AdjustBody,
	BillPreviewBody,
	PurchaseBillDto,
	ChallanReceiptBody,
	Created,
	CreditNoteBody,
	FillOpeningBillNumberBody,
	Itc04Table,
	LedgerEntry,
	MaterialBody,
	MaterialMovement,
	OrderEditBody,
	PaymentBody,
	PaymentsMeta,
	PaymentsParams,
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
	reorderRow,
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
	| 'challan'
	| 'openingPayable';

export const purchaseKeys = {
	all: queryRoots.purchase,
	lists: () => [...purchaseKeys.all, 'list'] as const,
	list: (name: string, filters: Record<string, unknown> = {}) =>
		[...purchaseKeys.lists(), name, filters] as const,
	details: (kind: DocKind) => [...purchaseKeys.all, 'detail', kind] as const,
	detail: (kind: DocKind, id: string) => [...purchaseKeys.details(kind), id] as const,
	derived: () => [...purchaseKeys.all, 'derived'] as const,
	ageing: () => [...purchaseKeys.derived(), 'ageing'] as const,
	balances: () => [...purchaseKeys.derived(), 'balances'] as const,
	reorder: () => [...purchaseKeys.derived(), 'reorder'] as const,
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
	challan: ['material'],
	openingPayable: []
};

/**
 * The lists a write of this kind moves (by the name each list is cached under): its own, and the ones that show a
 * figure it changes (a receipt moves what an order still waits for and what is left to bill; a payment, what is owing).
 */
const LISTS_MOVED: Readonly<Record<DocKind, readonly string[]>> = {
	supplier: ['suppliers'],
	material: ['materials'],
	// what is on order is taken off what to reorder
	order: ['orders', 'of-supplier-orders', 'reorder'],
	receipt: [
		'receipts',
		'orders',
		'of-supplier-orders',
		'of-supplier-receipts',
		'materials',
		'reorder'
	],
	bill: [
		'bills',
		'receipts',
		'of-supplier-receipts',
		'payables',
		'of-supplier-payables',
		'of-supplier-bills'
	],
	payment: ['payments', 'payables', 'of-supplier-payables', 'bills', 'of-supplier-bills'],
	debitNote: [
		'debit-notes',
		'bills',
		'of-supplier-bills',
		'payables',
		'of-supplier-payables',
		'materials'
	],
	challan: ['challans', 'materials'],
	// an opening bill's number shows on the payables and the supplier's statement
	openingPayable: ['payables', 'of-supplier-payables']
};

/** The option lists (the pickers) a write of this kind changes. */
const OPTIONS_MOVED: Readonly<Record<DocKind, ReadonlyArray<'suppliers' | 'materials'>>> = {
	supplier: ['suppliers'],
	material: ['materials'],
	order: [],
	receipt: ['materials'],
	bill: [],
	payment: [],
	debitNote: [],
	challan: ['materials'],
	openingPayable: []
};

/**
 * What a write re-reads: only the lists and pickers it moves (`LISTS_MOVED`, `OPTIONS_MOVED`), the derived views
 * (ageing, summary, balances), the ledgers and movements, and the details of the documents that carry its figures. A
 * write that changes a name every document shows (`names`: a supplier's rename) re-reads every list.
 */
function touches(kind: DocKind, names = false): QueryKey[] {
	return [
		...(names
			? [purchaseKeys.lists()]
			: LISTS_MOVED[kind].map((n) => [...purchaseKeys.lists(), n])),
		purchaseKeys.derived(),
		...OPTIONS_MOVED[kind].map((o) => purchaseKeys.options(o)),
		[...purchaseKeys.all, 'ledger'],
		[...purchaseKeys.all, 'movements'],
		// what a settlement is made against (the open bills, the credits) is read again after any write of the side
		creditKey('supplier'),
		...CARRIED_BY[kind].map((k) => purchaseKeys.details(k))
	];
}

/** The godown a settled receipt or return moved: the product lists and what is cached under a product (batches, ledger). */
const stockSlices = (): QueryKey[] => [
	sharedKeys.productLists(),
	sharedKeys.products(),
	sharedKeys.batchLedgers()
];

// ── Lists and details ───────────────────────────────────────────────

type Filters = Record<string, string | string[] | undefined>;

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
		read: () => ({
			queryKey: purchaseKeys.list(name, getFilters()),
			queryFn: async ({ cursor, signal }) => {
				const page = await fetchPage({ ...getFilters(), cursor }, signal);
				return { ...page, items: page.items.map(toRow) };
			}
		})
	});
}

/** The list of every section, by the name in its path; the filters are the section's own (`SECTION_FILTERS`). */
export const sectionRows: Readonly<
	Record<PurchaseSection, (getFilters?: () => Filters) => InfiniteList<PurchaseRowVm>>
> = {
	orders: (f) => rowsList('orders', api.listOrders, orderRow, f),
	receipts: (f) => rowsList('receipts', api.listReceipts, receiptRow, f),
	bills: (f) => rowsList('bills', api.listBills, billRow, f),
	payables: (f) => rowsList('payables', api.listPayables, payableRow, f),
	payments: (f) =>
		createInfiniteList<PurchaseRowVm, PaymentsMeta>({
			read: () => {
				const params = (f?.() ?? {}) as PaymentsParams;
				return {
					queryKey: purchaseKeys.list('payments', { ...params }),
					queryFn: async ({ cursor, signal }) => {
						const page = await api.listPayments({ ...params, cursor }, signal);
						return { ...page, items: page.items.map(paymentRow) };
					}
				};
			}
		}),
	returns: (f) => rowsList('debit-notes', api.listDebitNotes, debitNoteRow, f),
	suppliers: (f) => rowsList('suppliers', api.listSuppliers, supplierRow, f),
	materials: (f) => rowsList('materials', api.listMaterials, materialRow, f),
	// not paged: Go answers at most 100 of each kind, the lowest stock first
	reorder: (f) =>
		rowsList(
			'reorder',
			async (_params, signal) => {
				const { items, truncated } = await api.reorderSuggestions(signal);
				return { items, has_more: false, meta: { truncated } };
			},
			reorderRow,
			f
		),
	'job-work': (f) => rowsList('challans', api.listChallans, challanRow, f)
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

/**
 * A saga document's detail (a receipt, a return): read again, less often each time, while it is `pending`; a read that
 * finds another status re-reads the lists, what its outcome moved and the godown.
 */
function settling<T extends { status: string }>(
	kind: DocKind,
	get: (id: string, signal: AbortSignal) => Promise<T>
) {
	return (getId: () => string) =>
		createSettlingQuery<T>({
			getId,
			queryKey: (id) => purchaseKeys.detail(kind, id),
			read: get,
			statusOf: (doc) => doc.status,
			isMoving: (doc) => doc?.status === 'pending' || doc?.status === 'cancelling',
			onSettle: (qc) => {
				for (const queryKey of [...touches(kind), ...stockSlices()])
					void qc.invalidateQueries({ queryKey });
			}
		});
}

export const supplierQuery = detail('supplier', api.getSupplier);
export const materialQuery = detail('material', api.getMaterial);
export const orderQuery = detail('order', api.getOrder);
export const receiptQuery = settling('receipt', api.getReceipt);
/** A cancelled bill is read again until its receipts have their quantities back (`receipts_released`). */
export const billQuery = (getId: () => string) =>
	createSettlingQuery<PurchaseBillDto>({
		getId,
		queryKey: (id) => purchaseKeys.detail('bill', id),
		read: api.getBill,
		statusOf: (b) => (b.cancellation?.receipts_released ? 'released' : b.status),
		isMoving: (b) => b?.cancellation?.receipts_released === false,
		onSettle: (qc) => {
			for (const queryKey of touches('bill')) void qc.invalidateQueries({ queryKey });
		}
	});
export const paymentQuery = detail('payment', api.getPayment);
export const debitNoteQuery = settling('debitNote', api.getDebitNote);
export const challanQuery = detail('challan', api.getChallan);
/** A payables row of the old books (`kind: opening_bill`): its own resource, never a bill. */
export const openingPayableQuery = detail('openingPayable', api.getOpeningPayable);

/**
 * What a form offers from one supplier: its open purchase orders, the receipts not yet billed, the bills still owing, all
 * its bills. Every page is read (`has_more` is followed), so a supplier with many open documents loses none; only while a
 * supplier is chosen.
 */
function ofSupplier<T>(
	name: string,
	fetchPage: (
		params: { supplier_id: string; cursor?: string; page_size: number } & Record<
			string,
			string | number | undefined
		>,
		signal: AbortSignal
	) => Promise<Page<T>>,
	extra: Record<string, string> = {}
) {
	return (getSupplier: () => string, enabled: () => boolean = () => true) =>
		createQuery(() => {
			const supplier = getSupplier();
			return {
				queryKey: purchaseKeys.list(name, { supplier, ...extra }),
				queryFn: ({ signal }: { signal: AbortSignal }): Promise<T[]> =>
					fetchEveryPage(
						(cursor) =>
							fetchPage(
								{ supplier_id: supplier, page_size: MAX_PAGE_SIZE, cursor, ...extra },
								signal
							),
						{ signal }
					),
				enabled: enabled() && Boolean(supplier)
			};
		});
}

export const awaitingOrdersQuery = ofSupplier('of-supplier-orders', api.listOrders, {
	view: 'awaiting'
});
export const unbilledReceiptsQuery = ofSupplier('of-supplier-receipts', api.listReceipts, {
	to_bill: 'true'
});
/** A supplier's payables rows (what is owed, with how late): the overdue note of its credit reads them. */
export const payablesOfSupplierQuery = ofSupplier('of-supplier-payables', api.listPayables);
export const billsOfSupplierQuery = ofSupplier('of-supplier-bills', api.listBills, {
	status: 'live'
});

/** The ledger of a supplier (bills, payments, returns), newest first. */
export const supplierLedger = (
	getId: () => string,
	enabled: () => boolean = () => true
): InfiniteList<LedgerEntry> =>
	createInfiniteList({
		read: () => ({
			queryKey: purchaseKeys.ledger(getId()),
			queryFn: ({ cursor, signal }) => api.listSupplierLedger(getId(), { cursor }, signal)
		}),
		enabled
	});

/** The stock movements of a packing material, newest first. */
export const materialMovements = (getId: () => string): InfiniteList<MaterialMovement> =>
	createInfiniteList({
		read: () => ({
			queryKey: purchaseKeys.movements(getId()),
			queryFn: ({ cursor, signal }) => api.listMaterialMovements(getId(), { cursor }, signal)
		})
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

export const supplierOptionsQuery = (enabled: () => boolean = () => true, q?: () => string) =>
	createQuery(() => ({
		queryKey: q ? [...purchaseKeys.options('suppliers'), q()] : purchaseKeys.options('suppliers'),
		queryFn: ({ signal }) => api.supplierOptions(signal, q?.()),
		enabled: enabled(),
		staleTime: 30_000
	}));

export const materialOptionsQuery = (enabled: () => boolean = () => true, q?: () => string) =>
	createQuery(() => ({
		queryKey: q ? [...purchaseKeys.options('materials'), q()] : purchaseKeys.options('materials'),
		queryFn: ({ signal }) => api.materialOptions(signal, q?.()),
		enabled: enabled(),
		staleTime: 30_000
	}));

/** The ITC-04 return of a period, read when the person asks for it. */
/** One suggestion to reorder, found by its item id among what Go lists (the pane opens from the list's own read). */
export const reorderQuery = (getId: () => string) =>
	createQuery(() => ({
		queryKey: purchaseKeys.reorder(),
		queryFn: ({ signal }) => api.reorderSuggestions(signal),
		select: ({ items }) => items.find((i) => i.item_id === getId()) ?? null
	}));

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

/** Asks for one table of the ITC-04 return of a period as a file; `exportQuery` follows it until it is made. */
export const askItc04Mutation = () =>
	createResourceMutation({
		fn: (v: { from: string; to: string; table: Itc04Table }) =>
			api.askItc04Export(v.from, v.to, v.table),
		// an ask writes no record a screen shows
		invalidate: () => []
	});

export const exportQuery = (getId: () => string) =>
	createSettlingQuery<ExportJob>({
		getId,
		queryKey: (id) => [...purchaseKeys.all, 'export', id],
		read: getExport,
		statusOf: (e) => e.status,
		isMoving: (e) => e?.status === 'pending',
		onSettle: () => {}
	});

// ── Writes ──────────────────────────────────────────────────────────

const billPreviewRoot = [...queryRoots.purchase, 'bill-preview'] as const;

/** A create: the answer is `{ id, number, warnings }`, so the lists and what carries its figures are re-read. */
function creating<V>(
	kind: DocKind,
	fn: (vars: V) => Promise<Created | null>,
	successToast: (created: Created | null) => string,
	invalidateOnError?: () => readonly QueryKey[]
) {
	return createResourceMutation({
		fn,
		invalidate: () => touches(kind),
		invalidateOnError,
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
	{ names = false, rereadOnError = false }: { names?: boolean; rereadOnError?: boolean } = {}
) {
	return createResourceMutation({
		fn,
		writes: (v: V, doc) => [[purchaseKeys.detail(kind, v.id), doc]],
		invalidate: () => touches(kind, names),
		// a send refused because the document moved meanwhile (409 not_pending) leaves the screen stale until it is read
		invalidateOnError: rereadOnError ? (v: V) => [purchaseKeys.detail(kind, v.id)] : undefined,
		successToast,
		inlineErrors: true
	});
}

const named = (what: string) => (c: Created | null) =>
	c?.number ? `${what} ${c.number} saved` : `${what} saved`;

/** A document Inventory has not answered yet is "recorded", with what it is waiting for; one that needed nothing from it is saved. */
const savedOrPending = (what: string, waiting: string) => (c: Created | null) =>
	c?.status === 'pending'
		? `${what}${c.number ? ` ${c.number}` : ''} recorded, ${waiting}`
		: named(what)(c);

export const createSupplierMutation = () =>
	creating('supplier', api.createSupplier, named('Supplier'));
export const updateSupplierMutation = () =>
	changing(
		'supplier',
		({ id, body }: { id: string; body: SupplierBody }) => api.updateSupplier(id, body),
		'Supplier saved',
		// the name is on every document of the supplier
		{ names: true }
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
		(v: { id: string; body: AdjustBody; commandId: string }) =>
			api.adjustMaterial(v.id, v.body, v.commandId),
		'Stock adjusted'
	);

export const createOrderMutation = () =>
	creating('order', api.createOrder, named('Purchase order'));
/** The reorder screen's ticked shortages, one order per supplier; failures come back in the answer, never thrown. */
export const bulkReorderMutation = () =>
	createResourceMutation({
		fn: (v: { orders: SupplierOrder[]; commandIdFor: (supplierId: string) => string }) =>
			orderEach(v.orders, v.commandIdFor, api.createOrderOnce),
		invalidate: () => touches('order'),
		successToast: (_v, r) =>
			r.made.length > 0
				? `${plural(r.made.length, 'purchase order', 'purchase orders')} saved`
				: '',
		successToastVariant: (_v, r) => (r.failed.length > 0 ? 'warning' : 'success'),
		inlineErrors: true
	});
export const editOrderMutation = () =>
	changing(
		'order',
		({ id, body }: { id: string; body: OrderEditBody }) => api.editOrder(id, body),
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

/** Cancels a supplier payment: the payment answers (kept, marked cancelled), and the bills it paid are read again. */
export const cancelPaymentMutation = () =>
	changing(
		'payment',
		({ id, reason, commandId }: { id: string; reason: string; commandId: string }) =>
			api.cancelPayment(id, reason, commandId),
		'Payment cancelled',
		{ rereadOnError: true }
	);

export const postReceiptMutation = () =>
	creating(
		'receipt',
		(v: { body: Parameters<typeof api.postReceipt>[0]; commandId: string }) =>
			api.postReceipt(v.body, v.commandId),
		savedOrPending('Goods in', 'taking stock in')
	);
/** Sends a stalled receipt to Inventory again: the answer fills its detail, whose poll then watches it settle. */
export const retryReceiptMutation = () =>
	changing(
		'receipt',
		(v: { id: string; commandId: string }) => api.retryReceipt(v.id, v.commandId),
		'Sent again',
		{ rereadOnError: true }
	);
export const cancelReceiptMutation = () =>
	changing(
		'receipt',
		(v: { id: string; reason: string; commandId: string }) =>
			api.cancelReceipt(v.id, v.reason, v.commandId),
		'Cancel sent',
		{ rereadOnError: true }
	);
export const retryReceiptCancelMutation = () =>
	changing(
		'receipt',
		(v: { id: string; commandId: string }) => api.retryReceiptCancel(v.id, v.commandId),
		'Sent again',
		{ rereadOnError: true }
	);
export const abandonReceiptMutation = () =>
	changing(
		'receipt',
		(v: { id: string; commandId: string }) => api.abandonReceipt(v.id, v.commandId),
		'Stopped waiting',
		{ rereadOnError: true }
	);
export const postBillMutation = () =>
	creating(
		'bill',
		(v: { body: Parameters<typeof api.postBill>[0]; commandId: string }) =>
			api.postBill(v.body, v.commandId),
		named('Bill'),
		() => [billPreviewRoot] // a refused save: read the figures again
	);
export const cancelBillMutation = () =>
	changing(
		'bill',
		({ id, reason, commandId }: { id: string; reason: string; commandId: string }) =>
			api.cancelBill(id, reason, commandId),
		'Bill cancelled',
		{ rereadOnError: true }
	);
export const reviseBillMutation = () =>
	changing(
		'bill',
		(v: { id: string; body: Parameters<typeof api.reviseBill>[1]; commandId: string }) =>
			api.reviseBill(v.id, v.body, v.commandId),
		'Bill saved',
		{ rereadOnError: true }
	);
export const acceptVarianceMutation = () =>
	changing(
		'bill',
		(v: { id: string; version: number; commandId: string }) =>
			api.acceptVariance(v.id, v.version, v.commandId),
		'Rate difference accepted',
		{ rereadOnError: true }
	);
/** A supplier payment and the id of its submit: a resend of the same submit carries the same one. */
export interface PaymentSubmit {
	req: PaymentBody;
	commandId: string;
}
export const recordPaymentMutation = () =>
	creating(
		'payment',
		({ req, commandId }: PaymentSubmit) => api.recordPayment(req, commandId),
		named('Payment')
	);
export const issueDebitNoteMutation = () =>
	creating(
		'debitNote',
		(v: { body: Parameters<typeof api.issueDebitNote>[0]; commandId: string }) =>
			api.issueDebitNote(v.body, v.commandId),
		savedOrPending('Return', 'taking stock out')
	);
export const retryDebitNoteMutation = () =>
	changing(
		'debitNote',
		(v: { id: string; commandId: string }) => api.retryDebitNote(v.id, v.commandId),
		'Sent again',
		{ rereadOnError: true }
	);
export const recordCreditNoteMutation = () =>
	changing(
		'debitNote',
		(v: { id: string; body: CreditNoteBody; commandId: string }) =>
			api.recordCreditNote(v.id, v.body, v.commandId),
		'Credit note recorded'
	);
export const abandonDebitNoteMutation = () =>
	changing(
		'debitNote',
		(v: { id: string; commandId: string }) => api.abandonDebitNote(v.id, v.commandId),
		'Stopped waiting',
		{ rereadOnError: true }
	);
export const cancelDebitNoteMutation = () =>
	changing(
		'debitNote',
		(v: { id: string; reason: string; commandId: string }) =>
			api.cancelDebitNote(v.id, v.reason, v.commandId),
		'Return cancelled',
		{ rereadOnError: true }
	);
/** An opening bill's number, added once; "Complete your data", which counts it, is re-read too. */
export const fillOpeningPayableBillNumberMutation = () =>
	createResourceMutation({
		fn: ({ id, body }: { id: string; body: FillOpeningBillNumberBody }) =>
			api.fillOpeningPayableBillNumber(id, body),
		writes: (v, doc) => [[purchaseKeys.detail('openingPayable', v.id), doc]],
		invalidate: () => [...touches('openingPayable'), queryRoots.completeness],
		successToast: 'Bill number added',
		inlineErrors: true
	});
export const cancelOpeningPayableMutation = () =>
	createResourceMutation({
		fn: (v: { id: string; reason: string; commandId: string }) =>
			api.cancelOpeningPayable(v.id, v.reason, v.commandId),
		writes: (v, doc) => [[purchaseKeys.detail('openingPayable', v.id), doc]],
		// a cancel moves money the supplier's page shows; filling a bill number does not
		invalidate: () => [
			...touches('openingPayable'),
			purchaseKeys.details('supplier'),
			queryRoots.completeness
		],
		successToast: 'Opening balance cancelled',
		inlineErrors: true
	});
export const sendChallanMutation = () =>
	creating(
		'challan',
		(v: { body: Parameters<typeof api.sendChallan>[0]; commandId: string }) =>
			api.sendChallan(v.body, v.commandId),
		named('Challan')
	);
export const receiveChallanMutation = () =>
	changing(
		'challan',
		(v: { id: string; body: ChallanReceiptBody; commandId: string }) =>
			api.receiveChallan(v.id, v.body, v.commandId),
		'Job-work receipt recorded'
	);

export const cancelChallanMutation = () =>
	changing(
		'challan',
		(v: { id: string; reason: string; commandId: string }) =>
			api.cancelChallan(v.id, v.reason, v.commandId),
		'Challan cancelled',
		{ rereadOnError: true }
	);
export const cancelChallanReceiptMutation = () =>
	changing(
		'challan',
		(v: { id: string; receiptNo: number; reason: string; commandId: string }) =>
			api.cancelChallanReceipt(v.id, v.receiptNo, v.reason, v.commandId),
		'Receipt cancelled',
		{ rereadOnError: true }
	);
/**
 * A bill worked out before it is saved. A POST that only reads, so it is a query and invalidates nothing. Each body has
 * its own key, so a slow answer for earlier figures lands on those figures, never on newer ones; the answer carries the
 * body it was asked with. `client` is for a caller outside the query context.
 */
export function billPreviewQuery(
	getBody: () => BillPreviewBody | undefined,
	client?: () => QueryClient
) {
	return createQuery(() => {
		const body = getBody();
		return {
			queryKey: [...billPreviewRoot, body],
			// no body: nothing to ask yet
			queryFn: body
				? async ({ signal }: { signal: AbortSignal }) => ({
						asked: JSON.stringify(body),
						preview: await api.previewBill(body, signal)
					})
				: skipToken,
			refetchOnWindowFocus: false
		};
	}, client);
}

/** The sections whose list can be taken out as a file, each with who may; Reorder is worked out, not a list. */
export const SECTION_EXPORTS: Partial<
	Record<PurchaseSection, { access: AccessRule; run: typeof api.exportPayables; op: Operation }>
> = {
	orders: {
		access: EXPORT_ACCESS.purchaseOrders,
		run: api.exportPurchaseOrders,
		op: 'POST /v1/purchase/orders/export'
	},
	receipts: {
		access: EXPORT_ACCESS.purchaseOrders,
		run: api.exportGoodsReceipts,
		op: 'POST /v1/purchase/goods-receipts/export'
	},
	bills: {
		access: EXPORT_ACCESS.bills,
		run: api.exportBills,
		op: 'POST /v1/purchase/bills/export'
	},
	payables: {
		access: EXPORT_ACCESS.purchasePayments,
		run: api.exportPayables,
		op: 'POST /v1/purchase/payables/export'
	},
	payments: {
		access: EXPORT_ACCESS.purchasePayments,
		run: api.exportSupplierPayments,
		op: 'POST /v1/purchase/payments/export'
	},
	returns: {
		access: EXPORT_ACCESS.bills,
		run: api.exportDebitNotes,
		op: 'POST /v1/purchase/debit-notes/export'
	},
	suppliers: {
		access: EXPORT_ACCESS.suppliers,
		run: api.exportSuppliers,
		op: 'POST /v1/purchase/suppliers/export'
	},
	materials: {
		access: EXPORT_ACCESS.materials,
		run: api.exportMaterials,
		op: 'POST /v1/purchase/materials/export'
	},
	'job-work': {
		access: EXPORT_ACCESS.jobwork,
		run: api.exportJobWorkChallans,
		op: 'POST /v1/purchase/job-work-challans/export'
	}
};
