/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RefundInstruction` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RefundInstruction = /*#__PURE__*/ z
	.object({
		method: /*#__PURE__*/ z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		reference: /*#__PURE__*/ z.string().max(100).optional(),
		refunded_on: /*#__PURE__*/ z.string()
	})
	.passthrough();
