/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportOpeningPayableRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportOpeningPayableRow = /*#__PURE__*/ z.object({
	source_key: /*#__PURE__*/ z.string(),
	party_key: /*#__PURE__*/ z.string(),
	entry: /*#__PURE__*/ z.string().optional(),
	bill_number: /*#__PURE__*/ z.string().optional(),
	bill_date: /*#__PURE__*/ z.string().optional(),
	due_date: /*#__PURE__*/ z.string().optional(),
	bill_amount: /*#__PURE__*/ z.string().optional(),
	open_amount: /*#__PURE__*/ z.string().optional()
});
