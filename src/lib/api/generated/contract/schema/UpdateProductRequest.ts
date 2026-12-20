/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateProductRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateProductRequest = /*#__PURE__*/ z
	.object({
		name: /*#__PURE__*/ z.string().min(1).max(200),
		gst_rate_id: /*#__PURE__*/ z.string().uuid(),
		manufacturer: /*#__PURE__*/ z.string().max(200),
		generic_name: /*#__PURE__*/ z.string().max(200),
		composition: /*#__PURE__*/ z.string().max(1000),
		storage_condition: /*#__PURE__*/ z.string().max(200),
		default_sale_rate_paise: /*#__PURE__*/ z.number().int().gte(0),
		drug_schedule: /*#__PURE__*/ z.string(),
		product_category: /*#__PURE__*/ z.string().max(64),
		reorder_level: /*#__PURE__*/ z.number().int().gte(0).lte(2147483647),
		expiry_alert_threshold_days: /*#__PURE__*/ z.number().int().gte(0).lte(36500),
		dosage_form: /*#__PURE__*/ z.string().min(1).max(50),
		pack_size: /*#__PURE__*/ z.string().min(1).max(100),
		hsn_code: /*#__PURE__*/ z
			.string()
			.min(4)
			.max(8)
			.regex(/^([0-9]{4}|[0-9]{6}|[0-9]{8})$/),
		own_brand: /*#__PURE__*/ z.boolean()
	})
	.partial()
	.passthrough();
