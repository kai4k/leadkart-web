/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportBatchRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportBatchRow = /*#__PURE__*/ z
	.object({
		source_key: z.string(),
		product_key: z.string(),
		batch_number: z.string(),
		expiry: z.string(),
		manufacture_date: z.string(),
		mrp: z.string(),
		purchase_price: z.string(),
		opening_stock: z.string(),
		manufacturer_name: z.string(),
		manufacturer_key: z.string(),
		manufacturing_licence_number: z.string()
	})
	.partial();
