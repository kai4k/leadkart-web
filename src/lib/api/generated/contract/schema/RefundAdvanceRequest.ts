/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RefundAdvanceRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RefundAdvanceRequest = /*#__PURE__*/ z
	.object({
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		method: /*#__PURE__*/ z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		reference: /*#__PURE__*/ z.string().max(100).optional(),
		refunded_on: /*#__PURE__*/ z.string(),
		notes: /*#__PURE__*/ z.string().max(2000).optional()
	})
	.passthrough();
