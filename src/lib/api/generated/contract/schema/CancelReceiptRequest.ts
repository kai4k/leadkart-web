/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CancelReceiptRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { RefundInstruction } from './RefundInstruction';

export const CancelReceiptRequest = /*#__PURE__*/ z
	.object({
		reason: /*#__PURE__*/ z.string().min(1),
		order: /*#__PURE__*/ z.enum(['back_to_quotation', 'keep', 'cancel_order']).optional(),
		money: /*#__PURE__*/ z.enum(['keep_as_advance', 'refund']).optional(),
		refund: /*#__PURE__*/ RefundInstruction.optional()
	})
	.passthrough();
