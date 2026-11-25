/**
 * Gateway for the inventory module (`/v1/inventory/...`).
 *
 * Responsibilities (per CLAUDE.md "Gateway" rule):
 *   - HTTP shape + Zod-parse the response at the boundary.
 *   - NO business logic, NO state mutation.
 *
 * All requests are tenant-scoped via the BFF cookie — no tenant_id in
 * paths or bodies. Multipart uploads bypass the JSON client and hit
 * `/api/...` directly (BFF still injects cookies + CSRF transparently).
 */
import { seg } from '#lib/utils/path-segment.ts';
import { api, apiLegacy, parseResponse } from '#lib/api/client.ts';
import {
	batchDtoSchema,
	computedPricesResponseSchema,
	listBatchesResponseSchema,
	listGstRatesResponseSchema,
	listProductsResponseSchema,
	listStockMovementsResponseSchema,
	productCategoriesResponseSchema,
	productDtoSchema,
	stockMovementDtoSchema,
	type BatchDto,
	type ComputedPricesResponse,
	type CreateBatchRequest,
	type CreateMovementRequest,
	type CreateProductRequest,
	type DrugSchedule,
	type ListBatchesResponse,
	type ListGstRatesResponse,
	type ListProductsResponse,
	type ListStockMovementsResponse,
	type ProductDto,
	type ReferenceListResponse,
	type StockMovementDto,
	type UpdateProductRequest,
	type WriteOffBatchRequest
} from './schemas';

export type ProductSort =
	| 'brand_name:asc'
	| 'brand_name:desc'
	| 'created_at:desc'
	| 'created_at:asc'
	| 'total_quantity_available:asc'
	| 'total_quantity_available:desc'
	| 'earliest_expiry_at:asc';

export interface ListProductsParams {
	cursor?: string;
	limit?: number;
	q?: string;
	product_category?: string[];
	drug_schedule?: DrugSchedule[];
	low_stock?: boolean;
	expiring_within_days?: number;
	sort?: ProductSort;
}

function buildProductListQuery(params: ListProductsParams = {}): string {
	const qs = new URLSearchParams();
	if (params.cursor) qs.set('cursor', params.cursor);
	if (params.limit != null) qs.set('limit', String(params.limit));
	if (params.q) qs.set('q', params.q);
	for (const c of params.product_category ?? []) qs.append('product_category', c);
	for (const d of params.drug_schedule ?? []) qs.append('drug_schedule', d);
	if (params.low_stock != null) qs.set('low_stock', String(params.low_stock));
	if (params.expiring_within_days != null)
		qs.set('expiring_within_days', String(params.expiring_within_days));
	if (params.sort) qs.set('sort', params.sort);
	const s = qs.toString();
	return s ? `/v1/inventory/products?${s}` : '/v1/inventory/products';
}

// ── Products ─────────────────────────────────────────────────────────

export async function listProducts(params?: ListProductsParams): Promise<ListProductsResponse> {
	const raw = await apiLegacy.get<unknown>(buildProductListQuery(params));
	return parseResponse(listProductsResponseSchema, raw);
}

export async function getProduct(id: string): Promise<ProductDto> {
	const raw = await apiLegacy.get<unknown>(`/v1/inventory/products/${seg(id)}`);
	return parseResponse(productDtoSchema, raw);
}

export async function createProduct(body: CreateProductRequest): Promise<ProductDto> {
	const raw = await apiLegacy.post<unknown>('/v1/inventory/products', body);
	return parseResponse(productDtoSchema, raw);
}

export async function updateProduct(id: string, body: UpdateProductRequest): Promise<ProductDto> {
	const raw = await apiLegacy.patch<unknown>(`/v1/inventory/products/${seg(id)}`, body);
	return parseResponse(productDtoSchema, raw);
}

/** "Delete" on screen: the product goes inactive (ADR 0073, never deleted); 200 with the updated product. */
export async function deactivateProduct(id: string): Promise<ProductDto> {
	const raw = await apiLegacy.post<unknown>(`/v1/inventory/products/${seg(id)}/deactivate`, {});
	return parseResponse(productDtoSchema, raw);
}

// ── Batches ──────────────────────────────────────────────────────────

export interface ListBatchesParams {
	include_written_off?: boolean;
}

export async function listBatches(
	productId: string,
	params: ListBatchesParams = {}
): Promise<ListBatchesResponse> {
	const qs = new URLSearchParams();
	if (params.include_written_off != null)
		qs.set('include_written_off', String(params.include_written_off));
	const s = qs.toString();
	const path = s
		? `/v1/inventory/products/${seg(productId)}/batches?${s}`
		: `/v1/inventory/products/${seg(productId)}/batches`;
	const raw = await apiLegacy.get<unknown>(path);
	return parseResponse(listBatchesResponseSchema, raw);
}

export async function createBatch(productId: string, body: CreateBatchRequest): Promise<BatchDto> {
	const raw = await apiLegacy.post<unknown>(
		`/v1/inventory/products/${seg(productId)}/batches`,
		body
	);
	return parseResponse(batchDtoSchema, raw);
}

export async function writeOffBatch(
	batchId: string,
	body: WriteOffBatchRequest
): Promise<BatchDto> {
	const raw = await apiLegacy.post<unknown>(
		`/v1/inventory/batches/${seg(batchId)}/write-off`,
		body
	);
	return parseResponse(batchDtoSchema, raw);
}

export async function quarantineBatch(batchId: string): Promise<BatchDto> {
	const raw = await apiLegacy.post<unknown>(`/v1/inventory/batches/${seg(batchId)}/quarantine`, {});
	return parseResponse(batchDtoSchema, raw);
}

// ── Stock movements ──────────────────────────────────────────────────

export interface ListMovementsParams {
	cursor?: string;
	limit?: number;
	from?: string;
	to?: string;
}

export async function listMovements(
	productId: string,
	params: ListMovementsParams = {}
): Promise<ListStockMovementsResponse> {
	const qs = new URLSearchParams();
	if (params.cursor) qs.set('cursor', params.cursor);
	if (params.limit != null) qs.set('limit', String(params.limit));
	if (params.from) qs.set('from', params.from);
	if (params.to) qs.set('to', params.to);
	const s = qs.toString();
	const path = s
		? `/v1/inventory/products/${seg(productId)}/movements?${s}`
		: `/v1/inventory/products/${seg(productId)}/movements`;
	const raw = await apiLegacy.get<unknown>(path);
	return parseResponse(listStockMovementsResponseSchema, raw);
}

export async function createMovement(
	productId: string,
	body: CreateMovementRequest
): Promise<StockMovementDto> {
	const raw = await apiLegacy.post<unknown>(
		`/v1/inventory/products/${seg(productId)}/movements`,
		body
	);
	return parseResponse(stockMovementDtoSchema, raw);
}

// ── Reference data ───────────────────────────────────────────────────

/** Go answers `{ items: [{ category }] }`; the forms want the names. */
export async function listCategories(): Promise<ReferenceListResponse> {
	const out = await api.get('/v1/inventory/product-categories', productCategoriesResponseSchema);
	return { items: out.items.map((c) => c.category) };
}

/**
 * The company's own GST rates (active ones): what a product's rate is picked from. Go has no
 * category-to-rate defaults and no product types; a product takes the picked entry's `id` as `gst_rate_id`.
 */
export function listGstRates(): Promise<ListGstRatesResponse> {
	return api.get('/v1/company/gst-rates', listGstRatesResponseSchema, { query: { active: true } });
}

export async function getComputedPrices(productId: string): Promise<ComputedPricesResponse> {
	const raw = await apiLegacy.get<unknown>(
		`/v1/inventory/products/${seg(productId)}/computed-prices`
	);
	return parseResponse(computedPricesResponseSchema, raw);
}
