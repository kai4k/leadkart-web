/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReceiptRowDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ReceiptRowDto = /*#__PURE__*/ z
	.object({
		version: /*#__PURE__*/ z.number().int(),
		id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string(),
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		customer_name: /*#__PURE__*/ z.string(),
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		on_account_paise: /*#__PURE__*/ z.number().int().gte(0),
		refunded_paise: /*#__PURE__*/ z.number().int().gte(0),
		method: /*#__PURE__*/ z.enum([
			'upi',
			'neft',
			'rtgs',
			'imps',
			'cash',
			'card_offline',
			'order_transfer'
		]),
		reference: /*#__PURE__*/ z.string(),
		received_on: /*#__PURE__*/ z.string(),
		order_id: /*#__PURE__*/ z.string().uuid().optional(),
		order_number: /*#__PURE__*/ z.string().optional(),
		earmark: /*#__PURE__*/ z.enum(['none', 'pending', 'held', 'applied', 'released']),
		earmark_reason: /*#__PURE__*/ z
			.enum([
				'order_cancelled',
				'token_already_recorded',
				'order_not_awaiting_token',
				'receipt_cancelled'
			])
			.optional(),
		cancelled_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		stalled: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
