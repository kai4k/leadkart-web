/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ProductDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MissingFieldGap } from './MissingFieldGap';

export const ProductDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		sku: /*#__PURE__*/ z.string().min(1).max(64),
		name: /*#__PURE__*/ z.string().min(1).max(200),
		dosage_form: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		pack_size: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		hsn_code: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		gst_rate_bps: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.union([
				/*#__PURE__*/ z.literal(0),
				/*#__PURE__*/ z.literal(500),
				/*#__PURE__*/ z.literal(1800),
				/*#__PURE__*/ z.literal(4000)
			]),
			/*#__PURE__*/ z.null()
		]),
		own_brand: /*#__PURE__*/ z.union([/*#__PURE__*/ z.boolean(), /*#__PURE__*/ z.null()]),
		missing_fields: /*#__PURE__*/ z.array(MissingFieldGap),
		incomplete: /*#__PURE__*/ z.boolean(),
		manufacturer: /*#__PURE__*/ z.string().max(200).optional(),
		is_active: /*#__PURE__*/ z.boolean(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		product_category: /*#__PURE__*/ z.string().min(1).max(64),
		reorder_level: /*#__PURE__*/ z.number().int().gte(0).lte(2147483647),
		expiry_alert_threshold_days: /*#__PURE__*/ z.number().int().gte(0).lte(36500),
		stock_on_hand: /*#__PURE__*/ z.number().int().gte(0),
		stock_reserved: /*#__PURE__*/ z.number().int().gte(0),
		stock_available: /*#__PURE__*/ z.number().int().gte(0),
		stock_unsellable: /*#__PURE__*/ z.number().int().gte(0),
		stock_quarantined: /*#__PURE__*/ z.number().int().gte(0),
		gst_rate_id: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		gst_rate_label: /*#__PURE__*/ z.string().optional(),
		default_sale_rate_paise: /*#__PURE__*/ z.number().int().gte(0),
		generic_name: /*#__PURE__*/ z.string().optional(),
		composition: /*#__PURE__*/ z.string().optional(),
		storage_condition: /*#__PURE__*/ z.string().optional(),
		drug_schedule: /*#__PURE__*/ z.string().uuid().optional(),
		drug_schedule_label: /*#__PURE__*/ z.string().optional(),
		earliest_expiry: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
