/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReceiptCancelDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { HeldMoneyDto } from './HeldMoneyDto';

export const ReceiptCancelDto = /*#__PURE__*/ z
	.object({
		refusal: /*#__PURE__*/ z
			.enum([
				'already_cancelled',
				'receipt_token_pending',
				'receipt_refunded',
				'order_transfer_not_returned',
				'order_settling'
			])
			.optional(),
		order_choices: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z.enum(['back_to_quotation', 'keep', 'cancel_order'])
		),
		money: /*#__PURE__*/ HeldMoneyDto.optional()
	})
	.passthrough();
