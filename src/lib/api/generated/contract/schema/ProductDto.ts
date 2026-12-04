/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ProductDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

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
