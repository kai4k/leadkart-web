/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PaymentDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PaymentDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		order_id: /*#__PURE__*/ z.string().uuid().optional(),
		opening_receivable_id: /*#__PURE__*/ z.string().uuid().optional(),
		kind: /*#__PURE__*/ z.enum(['token', 'full', 'refund', 'cheque_return']),
		method: /*#__PURE__*/ z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		amount_paise: /*#__PURE__*/ z.number().int(),
		external_reference: /*#__PURE__*/ z.string().optional(),
		received_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
