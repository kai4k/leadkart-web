/**
 * TanStack Query hooks for Stock.
 *
 * Every read of one product lives under `keys.product(id)` (its detail, batches, FEFO order and ledger), so a write
 * that changes its stock invalidates that one prefix, and the lists that show its totals. A product write answers
 * the product (200) or nothing (204): `createResourceMutation` writes the answer into the detail (the response IS the
 * refetch) and re-reads it on a 204. Reference data (categories, schedule classes) changes rarely; the GST rates
 * are Company settings' own (`activeGstRatesQuery`).
 */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import { searchReady } from '#lib/utils/search-text.ts';
import { bulkToast } from '#lib/utils/bulk-change-toast.ts';
import * as api from './api';
import type { ProductBulkKind } from './bulk-actions';
import type {
	AddBatchBody,
	Batch,
	BatchRegisterRow,
	CorrectBatchBody,
	CorrectProductBody,
	CreateProductBody,
	ListBatchRegisterParams,
	ListMovementRegisterParams,
	MovementRegisterRow,
	FillBatchBody,
	ListProductsParams,
	LogMovementBody,
	StockChangeBody,
	Movement,
	Product,
	ProductMovement,
	UpdateProductBody
} from './schemas';

const root = queryRoots.inventory;

const keys = {
	lists: sharedKeys.productLists,
	list: (p: ListProductsParams) => [...keys.lists(), p] as const,
	product: (id: string) => [...sharedKeys.products(), id] as const,
	detail: (id: string) => [...keys.product(id), 'detail'] as const,
	batches: (id: string, expired: boolean) => [...keys.product(id), 'batches', expired] as const,
	fefo: (id: string) => [...keys.product(id), 'fefo'] as const,
	ledger: (id: string) => [...keys.product(id), 'ledger'] as const,
	batchLedger: (batchId: string) => [...sharedKeys.batchLedgers(), batchId] as const,
	batchRegister: (p: ListBatchRegisterParams) => [...keys.lists(), 'batch-register', p] as const,
	movementRegister: (p: ListMovementRegisterParams) =>
		[...keys.lists(), 'movement-register', p] as const,
	search: (q: string) => [...root, 'product-search', q] as const,
	categories: () => [...root, 'categories'] as const,
	scheduleClasses: () => [...root, 'schedule-classes'] as const
};

/** Categories and schedule classes: read by a form and a filter, changed in settings. */
const REFERENCE_STALE_MS = 10 * 60 * 1000;

// ── Reads ───────────────────────────────────────────────────────────

/** Every page of the products a view and its filters name, loaded as the list scrolls. */
export function productsList(
	getParams: () => ListProductsParams
): InfiniteList<Product, { sort?: string }> {
	return createInfiniteList<Product, { sort?: string }>({
		read: () => ({
			queryKey: keys.list(getParams()),
			queryFn: ({ cursor, signal }) => api.listProducts({ ...getParams(), cursor }, signal)
		})
	});
}

/** Every batch of the company, narrowed and sorted by Go. */
export function batchRegisterList(
	getParams: () => ListBatchRegisterParams
): InfiniteList<BatchRegisterRow, { sort?: string }> {
	return createInfiniteList<BatchRegisterRow, { sort?: string }>({
		read: () => ({
			queryKey: keys.batchRegister(getParams()),
			queryFn: ({ cursor, signal }) => api.listBatchRegister({ ...getParams(), cursor }, signal)
		})
	});
}

/** Every stock change of the company, narrowed and sorted by Go. */
export function movementRegisterList(
	getParams: () => ListMovementRegisterParams
): InfiniteList<MovementRegisterRow, { sort?: string }> {
	return createInfiniteList<MovementRegisterRow, { sort?: string }>({
		read: () => ({
			queryKey: keys.movementRegister(getParams()),
			queryFn: ({ cursor, signal }) => api.listMovementRegister({ ...getParams(), cursor }, signal)
		})
	});
}

/** The typeahead shows the first few matches; the person narrows by typing more. */
const PRODUCT_HITS = 20;

/** The products a document line can name, searched as the person types (two characters or more). */
export function productSearchQuery(getSearch: () => string) {
	return createQuery(() => ({
		queryKey: keys.search(getSearch().trim()),
		queryFn: async ({ signal }) =>
			(await api.listProducts({ search: getSearch().trim(), page_size: PRODUCT_HITS }, signal))
				.items,
		enabled: searchReady(getSearch()),
		staleTime: 30_000
	}));
}

export function productQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: keys.detail(getId()),
		queryFn: ({ signal }) => api.getProduct(getId(), signal),
		enabled: Boolean(getId())
	}));
}

/** The batches of a product, newest expiry first (Go's order); `getExpired` adds those past their last sale day. */
export function batchesList(
	getProductId: () => string,
	getExpired: () => boolean,
	enabled: () => boolean = () => true
): InfiniteList<Batch> {
	return createInfiniteList<Batch>({
		read: () => ({
			queryKey: keys.batches(getProductId(), getExpired()),
			queryFn: ({ cursor, signal }) =>
				api.listBatches(getProductId(), { include_expired: getExpired(), cursor }, signal)
		}),
		enabled: () => enabled() && Boolean(getProductId())
	});
}

/** Every batch of a product, for a picker that must offer them all. */
export function allBatchesQuery(getProductId: () => string, enabled: () => boolean = () => true) {
	return createQuery(() => ({
		queryKey: [...keys.batches(getProductId(), false), 'all'],
		queryFn: ({ signal }) => api.listAllBatches(getProductId(), {}, signal),
		enabled: enabled() && Boolean(getProductId())
	}));
}

/** The batches stock is sold from, soonest expiry first (FEFO). */
export function fefoBatchesQuery(getProductId: () => string, enabled: () => boolean = () => true) {
	return createQuery(() => ({
		queryKey: keys.fefo(getProductId()),
		queryFn: ({ signal }) => api.listFefoBatches(getProductId(), signal),
		enabled: enabled() && Boolean(getProductId())
	}));
}

/** The ledger of one product, every batch. */
export function productLedger(
	getProductId: () => string,
	enabled: () => boolean = () => true
): InfiniteList<ProductMovement> {
	return createInfiniteList<ProductMovement>({
		read: () => ({
			queryKey: keys.ledger(getProductId()),
			queryFn: ({ cursor, signal }) => api.listProductMovements(getProductId(), { cursor }, signal)
		}),
		enabled: () => enabled() && Boolean(getProductId())
	});
}

/** The ledger of one batch; held back until its dialog is open. */
export function batchLedger(
	getBatchId: () => string,
	enabled: () => boolean
): InfiniteList<Movement> {
	return createInfiniteList<Movement>({
		read: () => ({
			queryKey: keys.batchLedger(getBatchId()),
			queryFn: ({ cursor, signal }) => api.listBatchMovements(getBatchId(), { cursor }, signal)
		}),
		enabled: () => enabled() && Boolean(getBatchId())
	});
}

/** A reference read; `enabled` holds it back until the form or filter that needs it is open. */
const reference = <T>(
	queryKey: readonly unknown[],
	fn: (signal: AbortSignal) => Promise<T>,
	enabled: () => boolean
) =>
	createQuery(() => ({
		queryKey,
		queryFn: ({ signal }) => fn(signal),
		staleTime: REFERENCE_STALE_MS,
		enabled: enabled()
	}));

export const categoriesQuery = (enabled: () => boolean = () => true) =>
	reference(keys.categories(), api.listCategories, enabled);
export const scheduleClassesQuery = (enabled: () => boolean = () => true) =>
	reference(keys.scheduleClasses(), api.listScheduleClasses, enabled);

// ── Writes ──────────────────────────────────────────────────────────

/** A product write: the product is written into its detail (re-read on a 204) and the lists refresh. */
function productWrite<V extends { id: string }>(
	fn: (vars: V) => Promise<Product | null>,
	successToast: string,
	inlineErrors: boolean
) {
	return createResourceMutation({
		fn,
		writes: (v: V, product) => [[keys.detail(v.id), product]],
		// a filled gap leaves "Complete your data"
		invalidate: () => [keys.lists(), queryRoots.completeness],
		successToast,
		inlineErrors
	});
}

/** Go answers the new id: the lists refresh and the caller opens the product. */
export function createProductMutation() {
	return createResourceMutation({
		fn: (body: CreateProductBody) => api.createProduct(body),
		invalidate: () => [keys.lists()],
		successToast: 'Medicine added',
		inlineErrors: true
	});
}

export const updateProductMutation = () =>
	productWrite(
		(v: { id: string; body: UpdateProductBody }) => api.updateProduct(v.id, v.body),
		'Medicine saved',
		true
	);

/** A corrected medicine is written like an edited one; a correction is a repeatable command (`X-Command-Id`). */
export const correctProductMutation = () =>
	productWrite(
		(v: { id: string; body: CorrectProductBody; commandId: string }) =>
			api.correctProduct(v.id, v.body, v.commandId),
		'Medicine corrected',
		true
	);

export const deactivateProductMutation = () =>
	productWrite((v: { id: string }) => api.deactivateProduct(v.id), 'Medicine made inactive', false);

export const reactivateProductMutation = () =>
	productWrite((v: { id: string }) => api.reactivateProduct(v.id), 'Medicine made active', false);

const BULK_PRODUCTS = {
	deactivate: {
		send: (ids: string[], id: string) => api.deactivateProducts(ids, id),
		done: 'deactivated'
	},
	reactivate: {
		send: (ids: string[], id: string) => api.reactivateProducts(ids, id),
		done: 'reactivated'
	}
};
const BULK_SKIP_REASON = {
	product_not_found: 'Not found',
	unchanged: 'Already done',
	internal_error: 'Failed, try again'
};

/** Many medicines at once: their pages, the lists and "Complete your data" are all re-read. */
export function bulkProductsMutation() {
	return createResourceMutation({
		fn: (v: { kind: ProductBulkKind; ids: string[]; commandId: string }) =>
			BULK_PRODUCTS[v.kind].send(v.ids, v.commandId),
		invalidate: () => [keys.lists(), sharedKeys.products(), queryRoots.completeness],
		successToast: (v, data) =>
			bulkToast(
				data.changed,
				data.skipped,
				(code) => BULK_SKIP_REASON[code],
				BULK_PRODUCTS[v.kind].done
			),
		successToastVariant: (_v, data) => (data.skipped.length > 0 ? 'warning' : 'success')
	});
}

/** A new batch changes the product's batches, totals and ledger; its lists show the totals. */
export function addBatchMutation() {
	return createResourceMutation({
		fn: (v: { productId: string; body: AddBatchBody; commandId: string }) =>
			api.addBatch(v.productId, v.body, v.commandId),
		invalidate: (v) => [keys.product(v.productId), keys.lists()],
		successToast: 'Batch added',
		successToastVariant: (_v, r) => (r.warnings.length > 0 ? 'warning' : 'success'),
		inlineErrors: true
	});
}

/**
 * Fill what an import left missing on a batch: its product's batches, FEFO order and detail (the medicine's gaps) are
 * re-read, with the lists and "Complete your data". The batch answer is not written: it lives in pages of lists.
 */
export function fillBatchMutation() {
	return createResourceMutation({
		fn: (v: { productId: string; batchId: string; body: FillBatchBody }) =>
			api.fillBatch(v.batchId, v.body),
		invalidate: (v) => [keys.product(v.productId), keys.lists(), queryRoots.completeness],
		successToast: 'Batch saved',
		inlineErrors: true
	});
}

/** A corrected batch changes its medicine's batches and ledger, and the registers that list it. */
export function correctBatchMutation() {
	return createResourceMutation({
		fn: (v: { productId: string; batchId: string; body: CorrectBatchBody; commandId: string }) =>
			api.correctBatch(v.batchId, v.body, v.commandId),
		invalidate: (v) => [keys.product(v.productId), keys.lists()],
		successToast: 'Batch corrected',
		inlineErrors: true
	});
}

/** A blocked or unblocked batch changes what its medicine can sell, its ledger's batch and the registers. */
export function blockBatchMutation() {
	return createResourceMutation({
		fn: (v: {
			productId: string;
			batchId: string;
			change: 'block' | 'unblock';
			reason: string;
			commandId: string;
		}) => api.blockBatch(v.batchId, v.change, { reason: v.reason }, v.commandId),
		invalidate: (v) => [keys.product(v.productId), keys.lists()],
		successToast: 'Saved',
		inlineErrors: true
	});
}

export function requestStockChangeMutation() {
	return createResourceMutation({
		fn: (v: { body: StockChangeBody; commandId: string }) =>
			api.requestStockChange(v.body, v.commandId),
		invalidate: () => [queryRoots.stockChanges],
		successToast: 'Sent for approval',
		inlineErrors: true
	});
}

/** A movement made in error is taken back: at once, or as a request for a second person. */
export function reverseMovementMutation() {
	return createResourceMutation({
		fn: (v: { movementId: string; reason: string; commandId: string }) =>
			api.reverseMovement(v.movementId, v.reason, v.commandId),
		invalidate: () => [
			queryRoots.inventory,
			queryRoots.stockChanges,
			queryRoots.stockCounts,
			queryRoots.home
		],
		successToast: (_v, r) => (r.request_id ? 'Reversal sent for approval' : 'Reversed'),
		inlineErrors: true
	});
}

/** A movement answers the new balances, not the batch: everything that shows this product's stock is re-read. */
export function logMovementMutation() {
	return createResourceMutation({
		fn: (v: { productId: string; batchId: string; body: LogMovementBody; commandId: string }) =>
			api.logMovement(v.batchId, v.body, v.commandId),
		invalidate: (v) => [keys.product(v.productId), keys.batchLedger(v.batchId), keys.lists()],
		successToast: 'Stock updated',
		inlineErrors: true
	});
}

export { exportProducts, exportBatches } from './api';
