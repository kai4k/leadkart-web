/**
 * Inventory as Go sends it: the generated contract (`/inventory/products`, `/batches`, movements, the company's GST
 * rates and drug schedule classes). Nothing here restates a generated shape; a form schema extends the request
 * schema with our messages and the one change a person makes (money typed in rupees).
 *
 * A product has no price list and no product types in Go: its rate is the company GST entry it names (`gst_rate_id`),
 * and its HSN code, SKU, dosage form and pack size are fixed once it is made.
 */
import type { BATCH_WORDS, PRODUCT_WORDS } from '#lib/components/feedback/stock-words.ts';
import { z } from 'zod';
import { reasonField, requiredText } from '#lib/api/form-field-rules.ts';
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
	type BlockBatchRequest,
	type CorrectBatchRequest,
	type CorrectProductRequest,
	type LogMovementRequest,
	type RequestStockChangeRequest,
	type UpdateProductRequest,
	BulkProductsResponse,
	ListBatchRegisterResponse,
	ListMovementRegisterResponse,
	type BatchRegisterRowDto,
	type MovementRegisterRowDto
} from '#lib/api/generated/contract/inventory.ts';
import { CompanyScheduleClassesDto } from '#lib/api/generated/contract/company.ts';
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
/** What a bulk deactivate or reactivate did: how many changed, and each one Go left alone, by code. */
export const bulkProductsResponseSchema = BulkProductsResponse;
export type BulkProductsResult = z.infer<typeof BulkProductsResponse>;
export const fefoBatchesResponseSchema = FefoBatchesResponse;
export const listMovementsResponseSchema = ListMovementsResponse;

/** A line of the product-wide ledger: the batch line plus the number of its batch, so a line names its batch without a lookup. */
export type ProductMovement = z.output<typeof ProductMovementDto>;
export const listProductMovementsResponseSchema = ListProductMovementsResponse;

/** What Go's `GET /inventory/product-categories` answers: `{ items: [{ category }] }`. */
export const productCategoriesResponseSchema = ListProductCategoriesResponse;

/** The company's drug schedule classes and the mode of the field (`off` hides it, `required` demands it). */
export const scheduleClassesSchema = CompanyScheduleClassesDto;
export type ScheduleClasses = z.output<typeof scheduleClassesSchema>;

// ── List queries ────────────────────────────────────────────────────

type ProductStatus = 'active' | 'inactive' | 'all';

/**
 * The gaps the products list filters on (`?missing=`, workbook importer): a field the product misses, or `batch.<field>`
 * (the product has a batch that misses it), the product's and the batch's gap fields. Go refuses any other value (400
 * `invalid_missing_filter`).
 */
export type ProductMissingFilter = keyof typeof PRODUCT_WORDS | `batch.${keyof typeof BATCH_WORDS}`;

/** The filters and sort Go's `GET /inventory/products` reads; a list value is sent as a repeated parameter. */
export interface ListProductsParams extends CursorParams {
	status?: ProductStatus;
	search?: string;
	category?: string[];
	dosage_form?: string[];
	manufacturer?: string[];
	/** schedule class ids */
	schedule?: string[];
	/** GST rate ids */
	gst_rate?: string[];
	/** HSN code, starts-with */
	hsn?: string;
	out_of_stock?: boolean;
	own_brand?: boolean;
	sort?: string;
	low_stock?: boolean;
	/** Only products with stock held back (C-7). */
	quarantined?: boolean;
	expiring_within_days?: number;
	/** Only the products with this gap (an import left it out). */
	missing?: ProductMissingFilter;
}

/** A batch of any medicine, with its medicine's name; a stock change likewise. */
export type BatchRegisterRow = z.output<typeof BatchRegisterRowDto>;
export type MovementRegisterRow = z.output<typeof MovementRegisterRowDto>;
export const listBatchRegisterResponseSchema = ListBatchRegisterResponse;
export const listMovementRegisterResponseSchema = ListMovementRegisterResponse;

export interface ListBatchRegisterParams extends CursorParams {
	product_id?: string;
	status?: 'sellable' | 'quarantined' | 'expired';
	has_stock?: boolean;
	expiring_within_days?: number;
	expiry_from?: string;
	expiry_to?: string;
	maker?: string;
	/** batch number */
	q?: string;
	sort?: string;
}

export interface ListMovementRegisterParams extends CursorParams {
	type?: MovementType[];
	product_id?: string;
	batch_id?: string;
	occurred_from?: string;
	occurred_to?: string;
	sort?: string;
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
	/** `''` is not said; Go keeps the value it has. */
	own_brand: z.enum(['', 'yes', 'no']),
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

/**
 * A correction never clears a value: Go reads a member left out as unchanged and takes no empty text (BFF 5bs, 5bt).
 * So a value the record holds, blanked in the form, is that field's own error rather than a change silently dropped.
 * `printed` is what the form opened with, read when the form is checked.
 */
export function refusingBlanked<S extends z.ZodType<object>>(schema: S, printed: () => object): S {
	return schema.superRefine((values, ctx) => {
		const now = values as Record<string, unknown>;
		for (const [key, was] of Object.entries(printed())) {
			const held = was !== '' && was !== undefined;
			if (key !== 'reason' && held && (now[key] === '' || now[key] === undefined))
				ctx.addIssue({ code: 'custom', path: [key], message: 'form.errors.cannotBeEmpty' });
		}
	});
}

/**
 * Correct what a medicine was made with (Go's `CorrectProductRequest`): the value the person changed, with the reason.
 * A medicine an import left without one is filled from Edit, never corrected.
 */
export const correctProductFormSchema = z.object({
	reason: reasonField,
	hsn_code: z.union([z.literal(''), hsnField]),
	pack_size: optionalText(100),
	dosage_form: optionalText(50)
});
export type CorrectProductForm = z.output<typeof correctProductFormSchema>;
export type CorrectProductBody = z.input<typeof CorrectProductRequest>;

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
	// a batch an import landed without a number (lane LN): its number, as printed
	batch_number: optionalText(100).default(''),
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

/** Correct what is printed on a batch before its first use (Go's `CorrectBatchRequest`). */
export const correctBatchFormSchema = z.object({
	reason: reasonField,
	batch_number: optionalText(100),
	expiry_month: fillBatchFormSchema.shape.expiry_month,
	manufacture_date: z.string(),
	manufacturer_name: optionalText(200),
	manufacturing_licence_number: optionalText(100),
	mrp_rupees: fillBatchFormSchema.shape.mrp_rupees
});
export type CorrectBatchForm = z.output<typeof correctBatchFormSchema>;
export type CorrectBatchBody = z.input<typeof CorrectBatchRequest>;

/** Block or unblock a batch: why (Go's `BlockBatchRequest`). */
export const blockBatchFormSchema = z.object({ reason: reasonField });
export type BlockBatchBody = z.input<typeof BlockBatchRequest>;

/** The movements a person may log by hand: the order saga's `reservation` and `release` are not offered. */
const LOGGABLE_MOVEMENTS = [
	'inbound',
	'outbound',
	'adjustment',
	'quarantine',
	'release_quarantine',
	'write_off',
	// not a movement: a request to move units to the right batch (Go writes rebatch_out and rebatch_in)
	'rebatch'
] as const satisfies readonly (MovementType | 'rebatch')[];
export type LoggableMovement = (typeof LOGGABLE_MOVEMENTS)[number];

/** An adjustment says which way the count moves; the quantity stays positive (Go: `direction_required`). */
const ADJUSTMENT_DIRECTIONS = ['up', 'down'] as const;
const ADJUSTMENT = 'adjustment';

const hasTargetWhenMoving = (v: { type: string; target_batch_id?: string }) =>
	v.type !== 'rebatch' || Boolean(v.target_batch_id);

const hasDirectionWhenAdjusting = (v: { type: string; direction?: string }) =>
	v.type !== ADJUSTMENT || v.direction !== undefined;

export const logMovementFormSchema = z
	.object({
		type: z.enum(LOGGABLE_MOVEMENTS, 'form.required'),
		direction: z.enum(ADJUSTMENT_DIRECTIONS).optional(),
		target_batch_id: z.string().optional(),
		quantity: z
			.number('form.required')
			.int('form.errors.wholeNumber')
			.min(1, 'form.errors.atLeastOne')
			.max(MAX_COUNT),
		reason: requiredText(500, 'form.errors.reasonRequired'),
		source_reference: optionalText(200)
	})
	.refine(hasDirectionWhenAdjusting, { path: ['direction'], message: 'form.required' })
	.refine(hasTargetWhenMoving, {
		path: ['target_batch_id'],
		message: 'form.required'
	});
export type LogMovementForm = z.output<typeof logMovementFormSchema>;
export type LogMovementBody = z.input<typeof LogMovementRequest>;
export type StockChangeBody = z.input<typeof RequestStockChangeRequest>;
