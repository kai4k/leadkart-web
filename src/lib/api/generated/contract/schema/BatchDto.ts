/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BatchDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { MissingFieldGap } from './MissingFieldGap';

export const BatchDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		product_id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		batch_number: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		manufacture_date: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		expiry_month: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		expiry_date: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		manufacturer_name: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		manufacturing_licence_number: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.string(),
			/*#__PURE__*/ z.null()
		]),
		mrp_paise: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()]),
		purchase_price_paise: /*#__PURE__*/ z.number().int().gte(0).optional(),
		supplier_id: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		source_key: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		opening_stock_pending: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.string(),
			/*#__PURE__*/ z.null()
		]),
		missing_fields: /*#__PURE__*/ z.array(MissingFieldGap),
		incomplete: /*#__PURE__*/ z.boolean(),
		quantity_on_hand: /*#__PURE__*/ z.number().int().gte(0),
		quantity_reserved: /*#__PURE__*/ z.number().int().gte(0),
		quantity_quarantined: /*#__PURE__*/ z.number().int().gte(0),
		quantity_available: /*#__PURE__*/ z.number().int().gte(0),
		quantity_unsellable: /*#__PURE__*/ z.number().int().gte(0),
		sellable: /*#__PURE__*/ z.boolean(),
		last_sellable_day: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		past_printed_expiry: /*#__PURE__*/ z.boolean(),
		version: /*#__PURE__*/ z.number().int(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		committed: /*#__PURE__*/ z.boolean(),
		blocked: /*#__PURE__*/ z.boolean(),
		block_reason: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		replaced_by_batch_id: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		rebatch_in_transit: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.object({}).partial().passthrough(),
			/*#__PURE__*/ z.null()
		])
	})
	.passthrough();
