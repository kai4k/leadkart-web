/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportProductRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportProductRow = /*#__PURE__*/ z
	.object({
		source_key: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string(),
		sku: /*#__PURE__*/ z.string(),
		pack_size: /*#__PURE__*/ z.string(),
		dosage_form: /*#__PURE__*/ z.string(),
		hsn_code: /*#__PURE__*/ z.string(),
		gst_percent: /*#__PURE__*/ z.string(),
		own_brand: /*#__PURE__*/ z.string(),
		status: /*#__PURE__*/ z.string(),
		category: /*#__PURE__*/ z.string(),
		composition: /*#__PURE__*/ z.string(),
		drug_schedule: /*#__PURE__*/ z.string(),
		default_sale_rate: /*#__PURE__*/ z.string(),
		manufacturer: /*#__PURE__*/ z.string(),
		manufacturer_key: /*#__PURE__*/ z.string()
	})
	.partial();
