/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReceiptDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { AdvanceRefundDto } from './AdvanceRefundDto';
import { OrderEffectDto } from './OrderEffectDto';
import { ReceiptCancelDto } from './ReceiptCancelDto';
import { ReceiptRowDto } from './ReceiptRowDto';

export const ReceiptDto = /*#__PURE__*/ ReceiptRowDto.and(
	/*#__PURE__*/ z
		.object({
			notes: /*#__PURE__*/ z.string(),
			cancel_reason: /*#__PURE__*/ z.string().optional(),
			cancelled_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
			cancelled_by_support: /*#__PURE__*/ z.boolean(),
			created_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
			created_by_support: /*#__PURE__*/ z.boolean(),
			created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
			order_effect: /*#__PURE__*/ z.union([OrderEffectDto, /*#__PURE__*/ z.null()]),
			from_order_id: /*#__PURE__*/ z.string().uuid().optional(),
			from_order_number: /*#__PURE__*/ z.string().optional(),
			refunds: /*#__PURE__*/ z.array(AdvanceRefundDto),
			cancel: ReceiptCancelDto
		})
		.passthrough()
);
