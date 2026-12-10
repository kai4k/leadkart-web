/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportBatchRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportBatchRow = /*#__PURE__*/ z
	.object({
		source_key: /*#__PURE__*/ z.string(),
		product_key: /*#__PURE__*/ z.string(),
		batch_number: /*#__PURE__*/ z.string(),
		expiry: /*#__PURE__*/ z.string(),
		manufacture_date: /*#__PURE__*/ z.string(),
		mrp: /*#__PURE__*/ z.string(),
		purchase_price: /*#__PURE__*/ z.string(),
		opening_stock: /*#__PURE__*/ z.string(),
		manufacturer_name: /*#__PURE__*/ z.string(),
		manufacturer_key: /*#__PURE__*/ z.string(),
		manufacturing_licence_number: /*#__PURE__*/ z.string()
	})
	.partial();
