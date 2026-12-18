/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchasePayment` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchasePayment = /*#__PURE__*/ z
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
		applied_paise: /*#__PURE__*/ z.number().int(),
		cancelled_at: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		cancel_reason: /*#__PURE__*/ z.string(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		created_by_support: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
