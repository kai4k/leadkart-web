/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `inventory` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse, StatusCounts } from './common';

export const CreateProductRequest = /*#__PURE__*/ z
	.object({
		sku: z.string().min(1).max(64),
		name: z.string().min(1).max(200),
		dosage_form: z.string().min(1).max(50),
		pack_size: z.string().min(1).max(100),
		hsn_code: z
			.string()
			.min(4)
			.max(8)
			.regex(/^([0-9]{4}|[0-9]{6}|[0-9]{8})$/),
		gst_rate_id: z.string().uuid(),
		manufacturer: z.string().max(200).optional(),
		generic_name: z.string().max(200).optional(),
		composition: z.string().max(1000).optional(),
		storage_condition: z.string().max(200).optional(),
		default_sale_rate_paise: z.number().int().gte(0).optional(),
		drug_schedule: z.string().uuid().optional(),
		product_category: z.string().max(64).optional(),
		reorder_level: z.number().int().gte(0).lte(2147483647).optional().default(0),
		expiry_alert_threshold_days: z.number().int().gte(0).lte(36500).optional().default(90)
	})
	.passthrough();
export const CreateProductResponse = /*#__PURE__*/ z
	.object({ product_id: z.string().uuid() })
	.passthrough();
export const ProductDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		sku: z.string().min(1).max(64),
		name: z.string().min(1).max(200),
		dosage_form: z.string().min(1).max(50),
		pack_size: z.string().min(1).max(100),
		hsn_code: z.string().min(4).max(10),
		gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		manufacturer: z.string().max(200).optional(),
		is_active: z.boolean(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true }),
		product_category: z.string().min(1).max(64),
		reorder_level: z.number().int().gte(0).lte(2147483647),
		expiry_alert_threshold_days: z.number().int().gte(0).lte(36500),
		stock_on_hand: z.number().int().gte(0),
		stock_reserved: z.number().int().gte(0),
		stock_available: z.number().int().gte(0),
		stock_unsellable: z.number().int().gte(0),
		stock_quarantined: z.number().int().gte(0),
		gst_rate_id: z.string().uuid().optional(),
		gst_rate_label: z.string().optional(),
		default_sale_rate_paise: z.number().int().gte(0),
		generic_name: z.string().optional(),
		composition: z.string().optional(),
		storage_condition: z.string().optional(),
		drug_schedule: z.string().uuid().optional(),
		drug_schedule_label: z.string().optional(),
		earliest_expiry: z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
export const ListProductsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(ProductDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional(),
		status_counts: StatusCounts.optional()
	})
	.passthrough();
export const UpdateProductRequest = /*#__PURE__*/ z
	.object({
		name: z.string().min(1).max(200),
		gst_rate_id: z.string().uuid(),
		manufacturer: z.string().max(200),
		generic_name: z.string().max(200),
		composition: z.string().max(1000),
		storage_condition: z.string().max(200),
		default_sale_rate_paise: z.number().int().gte(0),
		drug_schedule: z.string(),
		product_category: z.string().max(64),
		reorder_level: z.number().int().gte(0).lte(2147483647),
		expiry_alert_threshold_days: z.number().int().gte(0).lte(36500)
	})
	.partial()
	.passthrough();
export const ProductCategoryDto = /*#__PURE__*/ z
	.object({ category: z.string().min(1).max(64) })
	.passthrough();
export const ListProductCategoriesResponse = /*#__PURE__*/ z
	.object({ items: z.array(ProductCategoryDto) })
	.passthrough();
export const MovementDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		batch_id: z.string().uuid(),
		product_id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		type: z.enum([
			'inbound',
			'outbound',
			'adjustment',
			'reservation',
			'release',
			'quarantine',
			'release_quarantine',
			'write_off',
			'return_to_maker'
		]),
		quantity: z.number().int(),
		quantity_on_hand_after: z.number().int().gte(0),
		reason: z.string().min(1).max(500),
		actor_membership_id: z.string().uuid(),
		source_reference: z.string().max(200).optional(),
		occurred_at: z.string().datetime({ offset: true }),
		direction: z.enum(['up', 'down']).optional()
	})
	.passthrough();
export const ProductMovementDto = /*#__PURE__*/ MovementDto.and(
	z.object({ batch_number: z.string() }).passthrough()
);
export const ListProductMovementsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(ProductMovementDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const AddBatchRequest = /*#__PURE__*/ z
	.object({
		batch_number: z.string().min(1).max(100),
		manufacture_date: z.string().datetime({ offset: true }),
		expiry_month: z.string().regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/),
		manufacturer_name: z.string().min(1).max(200),
		manufacturing_licence_number: z.string().min(1).max(100),
		mrp_paise: z.number().int().gte(0),
		purchase_price_paise: z.number().int().gte(0),
		initial_quantity: z.number().int().gte(0).optional()
	})
	.passthrough();
export const AddBatchResponse = /*#__PURE__*/ z
	.object({ batch_id: z.string().uuid(), warnings: z.array(z.literal('past_sellable_cutoff')) })
	.passthrough();
export const BatchDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		product_id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		batch_number: z.string().min(1).max(100),
		manufacture_date: z.string().datetime({ offset: true }),
		expiry_month: z.string().regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/),
		expiry_date: z.string().datetime({ offset: true }),
		manufacturer_name: z.string().min(1).max(200),
		manufacturing_licence_number: z.string().min(1).max(100),
		mrp_paise: z.number().int().gte(0),
		purchase_price_paise: z.number().int().gte(0),
		quantity_on_hand: z.number().int().gte(0),
		quantity_reserved: z.number().int().gte(0),
		quantity_quarantined: z.number().int().gte(0),
		quantity_available: z.number().int().gte(0),
		quantity_unsellable: z.number().int().gte(0),
		sellable: z.boolean(),
		last_sellable_day: z.string(),
		past_printed_expiry: z.boolean(),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListBatchesResponse = /*#__PURE__*/ z
	.object({ items: z.array(BatchDto), has_more: z.boolean(), next_cursor: z.string().optional() })
	.passthrough();
export const FefoBatchesResponse = /*#__PURE__*/ z
	.object({ items: z.array(BatchDto) })
	.passthrough();
export const LogMovementRequest = /*#__PURE__*/ z
	.object({
		type: z.enum([
			'inbound',
			'outbound',
			'adjustment',
			'quarantine',
			'release_quarantine',
			'write_off',
			'return_to_maker'
		]),
		quantity: z.number().int().gte(1),
		direction: z.enum(['up', 'down']).optional(),
		reason: z.string().min(1).max(500),
		source_reference: z.string().max(200).optional()
	})
	.passthrough();
export const LogMovementResponse = /*#__PURE__*/ z
	.object({
		movement_id: z.string().uuid(),
		quantity_on_hand_after: z.number().int().gte(0),
		quantity_quarantined_after: z.number().int().gte(0),
		warnings: z.array(z.literal('past_sellable_cutoff'))
	})
	.passthrough();
export const ListMovementsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(MovementDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();

export { ErrorResponse, StatusCounts };
