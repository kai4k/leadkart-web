/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PaymentDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PaymentDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		order_id: /*#__PURE__*/ z.string().uuid(),
		kind: /*#__PURE__*/ z.enum([
			'full',
			'refund',
			'refund_reversal',
			'cheque_return',
			'transfer_out'
		]),
		method: /*#__PURE__*/ z.enum([
			'upi',
			'neft',
			'rtgs',
			'imps',
			'cheque',
			'cash',
			'card_offline',
			'order_transfer'
		]),
		amount_paise: /*#__PURE__*/ z.number().int(),
		external_reference: /*#__PURE__*/ z.string().optional(),
		received_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		reverses_payment_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
