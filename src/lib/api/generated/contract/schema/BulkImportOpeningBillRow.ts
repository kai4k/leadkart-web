/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportOpeningBillRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportOpeningBillRow = /*#__PURE__*/ z
	.object({
		source_key: /*#__PURE__*/ z.string(),
		party_kind: /*#__PURE__*/ z.string(),
		party_key: /*#__PURE__*/ z.string(),
		entry: /*#__PURE__*/ z.string(),
		bill_number: /*#__PURE__*/ z.string(),
		bill_date: /*#__PURE__*/ z.string(),
		due_date: /*#__PURE__*/ z.string(),
		bill_amount: /*#__PURE__*/ z.string(),
		open_amount: /*#__PURE__*/ z.string()
	})
	.partial();
