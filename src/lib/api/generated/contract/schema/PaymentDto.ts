/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PaymentDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PaymentDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		order_id: z.string().uuid().optional(),
		opening_receivable_id: z.string().uuid().optional(),
		kind: z.enum(['token', 'full', 'refund', 'cheque_return']),
		method: z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		amount_paise: z.number().int(),
		external_reference: z.string().optional(),
		received_at: z.string().datetime({ offset: true })
	})
	.passthrough();
