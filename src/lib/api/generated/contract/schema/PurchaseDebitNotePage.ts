/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDebitNotePage` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseDebitNotePage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					number: z.string(),
					supplier_id: z.string().uuid(),
					supplier_name: z.string(),
					bill_id: z.string().uuid().optional(),
					reason: z.string(),
					supplier_credit_ref: z.string(),
					amount_paise: z.number().int(),
					created_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
