/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AdvanceRefundDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const AdvanceRefundDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string().optional(),
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		method: /*#__PURE__*/ z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		reference: /*#__PURE__*/ z.string(),
		refunded_on: /*#__PURE__*/ z.string(),
		reverses_id: /*#__PURE__*/ z.string().uuid().optional(),
		reversed_by_id: /*#__PURE__*/ z.string().uuid().optional(),
		reason: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
