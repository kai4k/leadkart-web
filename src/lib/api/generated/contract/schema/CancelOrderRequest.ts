/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CancelOrderRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { RefundInstruction } from './RefundInstruction';

export const CancelOrderRequest = /*#__PURE__*/ z
	.object({
		reason: /*#__PURE__*/ z.string().min(1),
		money: /*#__PURE__*/ z.enum(['keep_as_advance', 'refund']).optional(),
		refund: /*#__PURE__*/ RefundInstruction.optional()
	})
	.passthrough();
