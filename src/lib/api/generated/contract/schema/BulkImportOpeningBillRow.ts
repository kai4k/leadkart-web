/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportOpeningBillRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportOpeningBillRow = /*#__PURE__*/ z
	.object({
		source_key: z.string(),
		party_kind: z.string(),
		party_key: z.string(),
		entry: z.string(),
		bill_number: z.string(),
		bill_date: z.string(),
		due_date: z.string(),
		bill_amount: z.string(),
		open_amount: z.string()
	})
	.partial();
