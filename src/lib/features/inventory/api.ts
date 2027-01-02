/**
 * Gateway for the inventory module (`/v1/inventory/...`, `/v1/company/...`): Go's paths, Go's generated shapes.
 * HTTP shape and parse only: no business logic, no state.
 *
 * A product write answers the product as GET returns it (200), or 204 (`null`) when the caller may write but not
 * read it (ADR 0074); a create answers the new id (201). A batch is made with its opening stock in one request, and
 * stock moves ONLY through `POST /batches/{id}/movements` (write-off and quarantine are movement types).
 */
import { api } from '#lib/api/bff-client.ts';
import { conflictCodeOnField } from '#lib/api/api-errors.ts';
import { whileInProgress } from '#lib/api/in-progress.ts';
import { requestExport, type ExportFormat } from '#lib/api/export-jobs.ts';
import {
	cursorQuery,
	fetchAllPages,
	MAX_PAGE_SIZE,
	toPage,
	type AllPages,
	type CursorParams,
	type Page
} from '#lib/api/pagination.ts';
import { commandHeader } from '#lib/api/command-header.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	AddBatchResponse,
	CreateProductResponse,
	LogMovementResponse,
	CreatedStockChangeResponse,
	ReverseMovementResponse
} from '#lib/api/generated/contract/inventory.ts';
import {
	fefoBatchesResponseSchema,
	listBatchesResponseSchema,
	listMovementsResponseSchema,
	listProductMovementsResponseSchema,
	listProductsResponseSchema,
	bulkProductsResponseSchema,
	batchSchema,
	listBatchRegisterResponseSchema,
	listMovementRegisterResponseSchema,
	productCategoriesResponseSchema,
	productSchema,
	scheduleClassesSchema,
	type AddBatchBody,
	type Batch,
	type BatchRegisterRow,
	type ListBatchRegisterParams,
	type ListMovementRegisterParams,
	type MovementRegisterRow,
	type BulkProductsResult,
	type BlockBatchBody,
	type CorrectBatchBody,
	type CorrectProductBody,
	type CreateProductBody,
	type FillBatchBody,
	type ListProductsParams,
	type LogMovementBody,
	type StockChangeBody,
	type Movement,
	type Product,
	type ProductMovement,
	type ScheduleClasses,
	type UpdateProductBody
} from './schemas';

// ── Products ────────────────────────────────────────────────────────

/** Go's query for the medicines list and its export: a flag is sent only when on. */
function productsQuery(params: ListProductsParams) {
	const { low_stock, quarantined, out_of_stock, own_brand, cursor, page_size, ...filters } = params;
	return {
		...filters,
		low_stock: low_stock ? 'true' : undefined,
		quarantined: quarantined ? 'true' : undefined,
		out_of_stock: out_of_stock ? 'true' : undefined,
		own_brand: own_brand ? 'true' : undefined,
		...cursorQuery({ cursor, page_size })
	};
}

/** One keyset page of products, narrowed and sorted by Go; the answer says which sort it used. */
export async function listProducts(
	params: ListProductsParams = {},
	signal?: AbortSignal
): Promise<Page<Product, { sort?: string }>> {
	const res = await api.get('/v1/inventory/products', listProductsResponseSchema, {
		query: productsQuery(params),
		signal
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

export const exportProducts = (params: ListProductsParams, format: ExportFormat) =>
	requestExport('/v1/inventory/products/export', {
		...productsQuery({ ...params, cursor: undefined, page_size: undefined }),
		format
	});

export function getProduct(id: string, signal?: AbortSignal): Promise<Product> {
	return api.get(`/v1/inventory/products/${seg(id)}`, productSchema, { signal });
}

/** 201 `{ product_id }`: the caller opens the new product by id. */
export function createProduct(body: CreateProductBody): Promise<{ product_id: string }> {
	return api.postJson('/v1/inventory/products', body, CreateProductResponse);
}

export function updateProduct(id: string, body: UpdateProductBody): Promise<Product | null> {
	return api.patchResource(`/v1/inventory/products/${seg(id)}`, body, productSchema);
}

/** A product is never deleted (ADR 0073): it goes inactive, and stays readable. Idempotent. */
export function deactivateProduct(id: string): Promise<Product | null> {
	return api.postResource(`/v1/inventory/products/${seg(id)}/deactivate`, {}, productSchema);
}

export function reactivateProduct(id: string): Promise<Product | null> {
	return api.postResource(`/v1/inventory/products/${seg(id)}/reactivate`, {}, productSchema);
}

/** Deactivate or reactivate many medicines at once; each is its own change, one that cannot is skipped by code. */
const bulkProducts =
	(path: string) =>
	(ids: string[], commandId: string): Promise<BulkProductsResult> =>
		api.postJson(path, { product_ids: ids }, bulkProductsResponseSchema, {
			headers: { 'X-Command-Id': commandId }
		});

export const deactivateProducts = bulkProducts('/v1/inventory/products/deactivations');
export const reactivateProducts = bulkProducts('/v1/inventory/products/reactivations');

// ── Batches ─────────────────────────────────────────────────────────

function batchRegisterQuery(params: ListBatchRegisterParams) {
	const { has_stock, cursor, page_size, ...filters } = params;
	return {
		...filters,
		has_stock: has_stock ? 'true' : undefined,
		...cursorQuery({ cursor, page_size })
	};
}

/** One keyset page of every batch in the company; the answer says which sort it used. */
export async function listBatchRegister(
	params: ListBatchRegisterParams = {},
	signal?: AbortSignal
): Promise<Page<BatchRegisterRow, { sort?: string }>> {
	const res = await api.get('/v1/inventory/batches', listBatchRegisterResponseSchema, {
		query: batchRegisterQuery(params),
		signal
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

export const exportBatches = (params: ListBatchRegisterParams, format: ExportFormat) =>
	requestExport('/v1/inventory/batches/export', {
		...batchRegisterQuery({ ...params, cursor: undefined, page_size: undefined }),
		format
	});

/** One keyset page of every stock change in the company. */
export async function listMovementRegister(
	params: ListMovementRegisterParams = {},
	signal?: AbortSignal
): Promise<Page<MovementRegisterRow, { sort?: string }>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/inventory/movements', listMovementRegisterResponseSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

export interface ListBatchesParams extends CursorParams {
	/** include batches past their last sale day (Go leaves them out by default) */
	include_expired?: boolean;
}

export async function listBatches(
	productId: string,
	params: ListBatchesParams = {},
	signal?: AbortSignal
): Promise<Page<Batch>> {
	return toPage(
		await api.get(`/v1/inventory/products/${seg(productId)}/batches`, listBatchesResponseSchema, {
			query: {
				include_expired: params.include_expired ? 'true' : undefined,
				...cursorQuery(params)
			},
			signal
		}),
		'items'
	);
}

/** Every batch of a product, page after page: what a picker offers. */
export const listAllBatches = (
	productId: string,
	params: Pick<ListBatchesParams, 'include_expired'> = {},
	signal?: AbortSignal
): Promise<AllPages<Batch>> =>
	fetchAllPages(
		(cursor) => listBatches(productId, { ...params, cursor, page_size: MAX_PAGE_SIZE }, signal),
		{ signal }
	);

/** The live batches with stock, soonest expiry first (FEFO): the order stock is sold in. Not paged. */
export async function listFefoBatches(productId: string, signal?: AbortSignal): Promise<Batch[]> {
	const out = await api.get(
		`/v1/inventory/products/${seg(productId)}/fefo-batches`,
		fefoBatchesResponseSchema,
		{ signal }
	);
	return out.items;
}

/** 201 `{ batch_id, warnings }`; `past_sellable_cutoff` means it is already past its last sale day. */
export function addBatch(
	productId: string,
	body: AddBatchBody,
	commandId: string
): Promise<{ batch_id: string; warnings: string[] }> {
	return api.postJson(`/v1/inventory/products/${seg(productId)}/batches`, body, AddBatchResponse, {
		headers: commandHeader(commandId)
	});
}

// ── Stock movements ─────────────────────────────────────────────────

/** Fill what an import left missing (fill-only: 422 `field_already_set` for one Go holds). 200 the batch, 204 `null`. */
export async function fillBatch(batchId: string, body: FillBatchBody): Promise<Batch | null> {
	try {
		return await api.patchResource(`/v1/inventory/batches/${seg(batchId)}`, body, batchSchema);
	} catch (err) {
		// 409 `errors{batch_number: [already_exists]}`: another batch of the medicine has the number
		throw conflictCodeOnField(err, 'batch_number', 'already_exists', 'batch_number_taken');
	}
}

/**
 * Correct a batch's printed details before its first use (BFF 5bs): 409 `batch_committed` once it has been used, 409
 * `batch_number_taken`. 200 the batch, 204 `null`.
 */
export const correctBatch = (
	batchId: string,
	body: CorrectBatchBody,
	commandId: string
): Promise<Batch | null> =>
	whileInProgress(() =>
		api.postResource(`/v1/inventory/batches/${seg(batchId)}/corrections`, body, batchSchema, {
			headers: commandHeader(commandId)
		})
	);

/** Block (recall) a batch from sale, or unblock it, with why (PBI-95). 200 the batch, 204 `null`. */
export const blockBatch = (
	batchId: string,
	change: 'block' | 'unblock',
	body: BlockBatchBody,
	commandId: string
): Promise<Batch | null> =>
	whileInProgress(() =>
		api.postResource(
			change === 'block'
				? `/v1/inventory/batches/${seg(batchId)}/block`
				: `/v1/inventory/batches/${seg(batchId)}/unblock`,
			body,
			batchSchema,
			{ headers: commandHeader(commandId) }
		)
	);

/** Correct a medicine's HSN code, pack size or dosage form (BFF 5bt). 200 the medicine, 204 `null`. */
export const correctProduct = (
	id: string,
	body: CorrectProductBody,
	commandId: string
): Promise<Product | null> =>
	whileInProgress(() =>
		api.postResource(`/v1/inventory/products/${seg(id)}/corrections`, body, productSchema, {
			headers: commandHeader(commandId)
		})
	);

/** Log one movement on a batch; Go answers the new balances (201), not the batch. */
export function logMovement(batchId: string, body: LogMovementBody, commandId: string) {
	return api.postJson(
		`/v1/inventory/batches/${seg(batchId)}/movements`,
		body,
		LogMovementResponse,
		{ headers: commandHeader(commandId) }
	);
}

/** Ask for a change of the count (stock in or out, adjustment, write-off, batch move); a second person approves it. */
export function requestStockChange(body: StockChangeBody, commandId: string) {
	return api.postJson('/v1/inventory/adjustment-requests', body, CreatedStockChangeResponse, {
		headers: commandHeader(commandId)
	});
}

/** The ledger of one batch, newest first. */
export async function listBatchMovements(
	batchId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<Movement>> {
	return toPage(
		await api.get(`/v1/inventory/batches/${seg(batchId)}/movements`, listMovementsResponseSchema, {
			query: cursorQuery(params),
			signal
		}),
		'items'
	);
}

/** The ledger of a whole product (every batch), newest first. */
export async function listProductMovements(
	productId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<ProductMovement>> {
	return toPage(
		await api.get(
			`/v1/inventory/products/${seg(productId)}/movements`,
			listProductMovementsResponseSchema,
			{ query: cursorQuery(params), signal }
		),
		'items'
	);
}

// ── Reference data ──────────────────────────────────────────────────

/** The category names (the same list for every company), for the form and the filter. */
export async function listCategories(signal?: AbortSignal): Promise<string[]> {
	const out = await api.get('/v1/inventory/product-categories', productCategoriesResponseSchema, {
		signal
	});
	return out.items.map((c) => c.category);
}

/** The company's drug schedule classes (active) and whether the product form records one (`mode`). */
export function listScheduleClasses(signal?: AbortSignal): Promise<ScheduleClasses> {
	return api.get('/v1/company/drug-schedule-classes', scheduleClassesSchema, { signal });
}

/** Answers `request_id` while a second person has to approve it, else `movement_id` (done at once). */
export const reverseMovement = (movementId: string, reason: string, commandId: string) =>
	api.postJson(
		`/v1/inventory/movements/${encodeURIComponent(movementId)}/reversals`,
		{ reason },
		ReverseMovementResponse,
		{ headers: commandHeader(commandId) }
	);
