/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBillPage` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseBillPage = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					id: /*#__PURE__*/ z.string().uuid(),
					number: /*#__PURE__*/ z.string(),
					supplier_id: /*#__PURE__*/ z.string().uuid(),
					supplier_name: /*#__PURE__*/ z.string(),
					invoice_no: /*#__PURE__*/ z.string(),
					bill_date: /*#__PURE__*/ z.string(),
					due_on: /*#__PURE__*/ z.string(),
					review: /*#__PURE__*/ z.enum(['ok', 'needs_review']),
					status: /*#__PURE__*/ z.enum(['live', 'cancelled']),
					total_paise: /*#__PURE__*/ z.number().int(),
					outstanding_paise: /*#__PURE__*/ z.number().int(),
					created_at: /*#__PURE__*/ z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
