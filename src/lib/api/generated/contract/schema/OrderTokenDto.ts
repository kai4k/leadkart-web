/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OrderTokenDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const OrderTokenDto = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['receipt', 'cheque_payment']),
		receipt_id: /*#__PURE__*/ z.string().uuid().optional(),
		payment_id: /*#__PURE__*/ z.string().uuid().optional(),
		number: /*#__PURE__*/ z.string(),
		amount_paise: /*#__PURE__*/ z.number().int().gte(0),
		applied_paise: /*#__PURE__*/ z.number().int().gte(0),
		earmark: /*#__PURE__*/ z.enum(['pending', 'held', 'applied', 'released']).optional(),
		applying: /*#__PURE__*/ z.boolean(),
		stalled: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
