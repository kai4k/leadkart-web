/**
 * Gateway for the inventory module (`/v1/inventory/...`, `/v1/company/...`): Go's paths, Go's generated shapes.
 * HTTP shape and parse only: no business logic, no state.
 *
 * A product write answers the product as GET returns it (200), or 204 (`null`) when the caller may write but not
 * read it (ADR 0074); a create answers the new id (201). A batch is made with its opening stock in one request, and
 * stock moves ONLY through `POST /batches/{id}/movements` (write-off and quarantine are movement types).
 */
import { api } from '#lib/api/client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	AddBatchResponse,
	CreateProductResponse,
	LogMovementResponse
} from '#lib/api/generated/contract/inventory.ts';
import {
	fefoBatchesResponseSchema,
	listBatchesResponseSchema,
	listGstRatesResponseSchema,
	listMovementsResponseSchema,
	listProductMovementsResponseSchema,
	listProductsResponseSchema,
	batchSchema,
	productCategoriesResponseSchema,
	productSchema,
	scheduleClassesSchema,
	type AddBatchBody,
	type Batch,
	type CreateProductBody,
	type FillBatchBody,
	type GstRate,
	type ListProductsParams,
	type LogMovementBody,
	type Movement,
	type Product,
	type ProductMovement,
	type ScheduleClasses,
	type UpdateProductBody
} from './schemas';

// ── Products ────────────────────────────────────────────────────────

/** One keyset page of products, newest first, narrowed by the filters Go reads (`status`, search, stock). */
export async function listProducts(
	params: ListProductsParams = {},
	signal?: AbortSignal
): Promise<Page<Product>> {
	const {
		status,
		search,
		category,
		dosage_form,
		manufacturer,
		low_stock,
		quarantined,
		expiring_within_days,
		missing
	} = params;
	return toPage(
		await api.get('/v1/inventory/products', listProductsResponseSchema, {
			query: {
				status,
				search,
				category,
				dosage_form,
				manufacturer,
				low_stock: low_stock ? 'true' : undefined,
				quarantined: quarantined ? 'true' : undefined,
				expiring_within_days,
				missing,
				...cursorQuery(params)
			},
			signal
		}),
		'items'
	);
}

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

// ── Batches ─────────────────────────────────────────────────────────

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
	body: AddBatchBody
): Promise<{ batch_id: string; warnings: string[] }> {
	return api.postJson(`/v1/inventory/products/${seg(productId)}/batches`, body, AddBatchResponse);
}

// ── Stock movements ─────────────────────────────────────────────────

/** Log one movement on a batch; Go answers the new balances (201), not the batch. */
/** Fill what an import left missing (fill-only: 422 `field_already_set` for one Go holds). 200 the batch, 204 `null`. */
export function fillBatch(batchId: string, body: FillBatchBody): Promise<Batch | null> {
	return api.patchResource(`/v1/inventory/batches/${seg(batchId)}`, body, batchSchema);
}

export function logMovement(batchId: string, body: LogMovementBody) {
	return api.postJson(`/v1/inventory/batches/${seg(batchId)}/movements`, body, LogMovementResponse);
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

/**
 * The company's own GST rates (active ones): what a product's rate is picked from. Go has no category-to-rate
 * defaults and no product types; a product takes the picked entry's `id` as `gst_rate_id`.
 */
export async function listGstRates(signal?: AbortSignal): Promise<GstRate[]> {
	const out = await api.get('/v1/company/gst-rates', listGstRatesResponseSchema, {
		query: { active: true },
		signal
	});
	return out.items;
}

/** The company's drug schedule classes (active) and whether the product form records one (`mode`). */
export function listScheduleClasses(signal?: AbortSignal): Promise<ScheduleClasses> {
	return api.get('/v1/company/drug-schedule-classes', scheduleClassesSchema, { signal });
}
