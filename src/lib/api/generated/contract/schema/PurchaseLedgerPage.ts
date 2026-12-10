/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseLedgerPage` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseLedgerPage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					kind: z.enum(['bill', 'payment', 'debit_note', 'opening_bill']),
					document_id: z.string().uuid(),
					number: z.string(),
					date: z.string(),
					debit_paise: z.number().int(),
					credit_paise: z.number().int(),
					created_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
