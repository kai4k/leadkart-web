/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchasePaymentPage` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ListSort } from './ListSort';

export const PurchasePaymentPage = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					id: /*#__PURE__*/ z.string().uuid(),
					number: /*#__PURE__*/ z.string(),
					supplier_id: /*#__PURE__*/ z.string().uuid(),
					supplier_name: /*#__PURE__*/ z.string(),
					amount_paise: /*#__PURE__*/ z.number().int(),
					method: /*#__PURE__*/ z.string(),
					reference: /*#__PURE__*/ z.string(),
					paid_on: /*#__PURE__*/ z.string(),
					on_account_paise: /*#__PURE__*/ z.number().int(),
					created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
					cancelled_at: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()])
				})
				.passthrough()
		),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		sort: /*#__PURE__*/ ListSort.regex(/^[a-z][a-z0-9_]*(:(asc|desc))?$/)
	})
	.passthrough();
