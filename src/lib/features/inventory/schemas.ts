/**
 * Inventory as Go sends it: the generated contract (`/inventory/products`, `/batches`, movements, the company's GST
 * rates and drug schedule classes). Nothing here restates a generated shape; a form schema extends the request
 * schema with our messages and the one change a person makes (money typed in rupees).
 *
 * A product has no price list and no product types in Go: its rate is the company GST entry it names (`gst_rate_id`),
 * and its HSN code, SKU, dosage form and pack size are fixed once it is made.
 */
import { z } from 'zod';
import { requiredText } from '#lib/api/request-schema.ts';
import type { CursorParams } from '#lib/api/pagination.ts';
import {
	BatchDto,
	FefoBatchesResponse,
	ListBatchesResponse,
	ListMovementsResponse,
	ListProductCategoriesResponse,
	ListProductMovementsResponse,
	ListProductsResponse,
	MovementDto,
	ProductDto,
	type ProductMovementDto,
	type AddBatchRequest,
	type CreateProductRequest,
	type FillBatchRequest,
	type LogMovementRequest,
	type UpdateProductRequest
} from '#lib/api/generated/contract/inventory.ts';
import {
	CompanyScheduleClassesDto,
	ListCompanyGstRatesResponse,
	type CompanyGstRateDto
} from '#lib/api/generated/contract/company.ts';
import { parseExpiryMonth } from '#lib/utils/expiry-month.ts';

// ── Records ─────────────────────────────────────────────────────────

export const productSchema = ProductDto;
export type Product = z.output<typeof productSchema>;

export const batchSchema = BatchDto;
export type Batch = z.output<typeof batchSchema>;

export const movementSchema = MovementDto;
export type Movement = z.output<typeof movementSchema>;
export type MovementType = Movement['type'];

export const listProductsResponseSchema = ListProductsResponse;
export const listBatchesResponseSchema = ListBatchesResponse;
export const fefoBatchesResponseSchema = FefoBatchesResponse;
export const listMovementsResponseSchema = ListMovementsResponse;

/** A line of the product-wide ledger: the batch line plus the number of its batch, so a line names its batch without a lookup. */
export type ProductMovement = z.output<typeof ProductMovementDto>;
export const listProductMovementsResponseSchema = ListProductMovementsResponse;

/** What Go's `GET /inventory/product-categories` answers: `{ items: [{ category }] }`. */
export const productCategoriesResponseSchema = ListProductCategoriesResponse;

/** One entry of the company's own GST list; a product sends the entry's `id` as `gst_rate_id`. */
export type GstRate = z.output<typeof CompanyGstRateDto>;
export const listGstRatesResponseSchema = ListCompanyGstRatesResponse;

/** The company's drug schedule classes and the mode of the field (`off` hides it, `required` demands it). */
export const scheduleClassesSchema = CompanyScheduleClassesDto;
export type ScheduleClasses = z.output<typeof scheduleClassesSchema>;

// ── List queries ────────────────────────────────────────────────────

type ProductStatus = 'active' | 'inactive' | 'all';

/** The filters Go's `GET /inventory/products` reads; the order is fixed (newest first), there is no `sort`. */
/**
 * The gaps the products list filters on (`?missing=`, workbook importer): a field the product misses, or `batch.<field>`
 * (the product has a batch that misses it). Go refuses any other value (400 `invalid_missing_filter`).
 */
export const PRODUCT_MISSING_FILTERS = [
	{ value: 'hsn_code', label: 'HSN' },
	{ value: 'gst_rate', label: 'GST rate' },
	{ value: 'dosage_form', label: 'Dosage form' },
	{ value: 'pack_size', label: 'Pack size' },
	{ value: 'drug_schedule', label: 'Drug schedule' },
	{ value: 'batch.expiry_date', label: 'A batch’s expiry' },
	{ value: 'batch.mrp', label: 'A batch’s MRP' },
	{ value: 'batch.purchase_price', label: 'A batch’s purchase price' },
	{ value: 'batch.manufacturer_name', label: 'A batch’s maker' },
	{ value: 'batch.manufacturing_licence_number', label: 'A batch’s maker licence' }
] as const;
export type ProductMissingFilter = (typeof PRODUCT_MISSING_FILTERS)[number]['value'];

export interface ListProductsParams extends CursorParams {
	status?: ProductStatus;
	search?: string;
	category?: string;
	dosage_form?: string;
	manufacturer?: string;
	low_stock?: boolean;
	/** Only products with stock held back (C-7). */
	quarantined?: boolean;
	expiring_within_days?: number;
	/** Only the products with this gap (an import left it out). */
	missing?: ProductMissingFilter;
}

// ── Forms ───────────────────────────────────────────────────────────

/** Go: HSN is 4, 6 or 8 digits. */
const hsnField = z
	.string()
	.trim()
	.regex(/^([0-9]{4}|[0-9]{6}|[0-9]{8})$/, 'form.errors.hsnInvalid');

/** A text a person may leave blank: the form holds a string, blank means none. */
const optionalText = (max: number) => z.string().trim().max(max, 'form.tooLong');

/** The largest amount a form takes, in rupees (Go's paise column is a bigint; this keeps a typo out). */
const MAX_RUPEES = 10_000_000;
/** Go's int32 columns: `reorder_level` and quantities. */
const MAX_COUNT = 2_147_483_647;
const MAX_ALERT_DAYS = 36_500;

const rupees = z.number().min(0, 'form.errors.notNegative').max(MAX_RUPEES).optional();
const wholeCount = (max: number) =>
	z
		.number('form.errors.wholeNumber')
		.int('form.errors.wholeNumber')
		.min(0, 'form.errors.notNegative')
		.max(max);

/** The fields a product's form shares, create and edit. The rate is typed in rupees (`default_sale_rupees`). */
const productFormFields = {
	name: requiredText(200),
	gst_rate_id: z.string().min(1, 'form.required'),
	manufacturer: optionalText(200),
	generic_name: optionalText(200),
	composition: optionalText(1000),
	storage_condition: optionalText(200),
	default_sale_rupees: rupees,
	drug_schedule: z.string(),
	product_category: optionalText(64),
	reorder_level: wholeCount(MAX_COUNT),
	expiry_alert_threshold_days: wholeCount(MAX_ALERT_DAYS)
};

/** A new product: the form's values (what a person types) before they become Go's `CreateProductRequest`. */
export const createProductFormSchema = z.object({
	sku: requiredText(64),
	dosage_form: requiredText(50),
	pack_size: requiredText(100),
	hsn_code: hsnField,
	...productFormFields
});
export type CreateProductForm = z.output<typeof createProductFormSchema>;

/**
 * Edit: SKU, dosage form, pack size and HSN code are fixed once a product has them (Go's `UpdateProductRequest`). One an
 * import left missing is filled here once (fill-only): blank leaves it missing.
 */
export const updateProductFormSchema = z.object({
	...productFormFields,
	dosage_form: optionalText(50),
	pack_size: optionalText(100),
	hsn_code: z.union([z.literal(''), hsnField])
});
export type UpdateProductForm = z.output<typeof updateProductFormSchema>;

/**
 * A product form under the company's drug schedule mode (`ScheduleClasses.mode`): when the company made the schedule
 * required, a blank one is the form's own error on the field, not Go's 422 after the submit.
 */
export function withScheduleMode<S extends z.ZodType<{ drug_schedule: string }>>(
	schema: S,
	mode: ScheduleClasses['mode']
): S {
	return mode === 'required'
		? schema.refine((v) => v.drug_schedule.trim().length > 0, {
				path: ['drug_schedule'],
				message: 'form.required'
			})
		: schema;
}

export type CreateProductBody = z.input<typeof CreateProductRequest>;
export type UpdateProductBody = z.input<typeof UpdateProductRequest>;

/** The batch's printed expiry as a person types it (`03/2027`); `parseExpiryMonth` turns it into Go's `YYYY-MM`. */
export const addBatchFormSchema = z.object({
	batch_number: requiredText(100),
	manufacture_date: z.string().min(1, 'form.required'),
	expiry_month: z
		.string()
		.min(1, 'form.required')
		.refine((v) => parseExpiryMonth(v) !== undefined, 'form.errors.expiryMonthInvalid'),
	manufacturer_name: requiredText(200),
	manufacturing_licence_number: requiredText(100),
	mrp_rupees: z.number('form.required').positive('form.errors.amountPositive').max(MAX_RUPEES),
	purchase_rupees: z.number('form.required').positive('form.errors.amountPositive').max(MAX_RUPEES),
	initial_quantity: wholeCount(MAX_COUNT).optional()
});
export type AddBatchForm = z.output<typeof addBatchFormSchema>;
export type AddBatchBody = z.input<typeof AddBatchRequest>;

/**
 * Fill what an import left missing on a batch (Go's fill-only `FillBatchRequest`): the form asks only for what is
 * missing, a blank one is not sent, and a value Go already holds is never changed.
 */
export const fillBatchFormSchema = z.object({
	expiry_month: z
		.string()
		.trim()
		.refine((v) => !v || parseExpiryMonth(v) !== undefined, 'form.errors.expiryMonthInvalid')
		.default(''),
	manufacture_date: z.string().default(''),
	manufacturer_name: optionalText(200).default(''),
	manufacturing_licence_number: optionalText(100).default(''),
	mrp_rupees: z.number().positive('form.errors.amountPositive').max(MAX_RUPEES).optional(),
	purchase_rupees: z.number().positive('form.errors.amountPositive').max(MAX_RUPEES).optional()
});
export type FillBatchForm = z.output<typeof fillBatchFormSchema>;
export type FillBatchBody = z.input<typeof FillBatchRequest>;

/** The movements a person may log by hand: the order saga's `reservation` and `release` are not offered. */
const LOGGABLE_MOVEMENTS = [
	'inbound',
	'outbound',
	'adjustment',
	'quarantine',
	'release_quarantine',
	'write_off',
	'return_to_maker'
] as const satisfies readonly MovementType[];
export type LoggableMovement = (typeof LOGGABLE_MOVEMENTS)[number];

/** An adjustment says which way the count moves; the quantity stays positive (Go: `direction_required`). */
const ADJUSTMENT_DIRECTIONS = ['up', 'down'] as const;
const ADJUSTMENT = 'adjustment';

const hasDirectionWhenAdjusting = (v: { type: string; direction?: string }) =>
	v.type !== ADJUSTMENT || v.direction !== undefined;

export const logMovementFormSchema = z
	.object({
		type: z.enum(LOGGABLE_MOVEMENTS, 'form.required'),
		direction: z.enum(ADJUSTMENT_DIRECTIONS).optional(),
		quantity: z
			.number('form.required')
			.int('form.errors.wholeNumber')
			.min(1, 'form.errors.atLeastOne')
			.max(MAX_COUNT),
		reason: requiredText(500, 'form.errors.reasonRequired'),
		source_reference: optionalText(200)
	})
	.refine(hasDirectionWhenAdjusting, { path: ['direction'], message: 'form.required' });
export type LogMovementForm = z.output<typeof logMovementFormSchema>;
export type LogMovementBody = z.input<typeof LogMovementRequest>;
