/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportProductRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportProductRow = /*#__PURE__*/ z
	.object({
		source_key: z.string(),
		name: z.string(),
		sku: z.string(),
		pack_size: z.string(),
		dosage_form: z.string(),
		hsn_code: z.string(),
		gst_percent: z.string(),
		own_brand: z.string(),
		status: z.string(),
		category: z.string(),
		composition: z.string(),
		drug_schedule: z.string(),
		default_sale_rate: z.string(),
		manufacturer: z.string(),
		manufacturer_key: z.string()
	})
	.partial();
