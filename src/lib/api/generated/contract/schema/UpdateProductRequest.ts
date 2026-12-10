/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateProductRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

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
		expiry_alert_threshold_days: z.number().int().gte(0).lte(36500),
		dosage_form: z.string().min(1).max(50),
		pack_size: z.string().min(1).max(100),
		hsn_code: z
			.string()
			.min(4)
			.max(8)
			.regex(/^([0-9]{4}|[0-9]{6}|[0-9]{8})$/)
	})
	.partial()
	.passthrough();
