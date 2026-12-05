/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordTokenPaymentRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RecordTokenPaymentRequest = /*#__PURE__*/ z
	.object({
		method: z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		amount_paise: z.number().int().gte(1),
		external_reference: z.string().optional(),
		notes: z.string().optional()
	})
	.passthrough();
