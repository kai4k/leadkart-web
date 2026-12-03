/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordPaymentRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RecordPaymentRequest = /*#__PURE__*/ z
	.object({
		kind: z.enum(['token', 'full', 'refund']),
		method: z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		amount_paise: z.number().int().gte(1),
		external_reference: z.string().optional(),
		notes: z.string().optional(),
		received_at: z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
