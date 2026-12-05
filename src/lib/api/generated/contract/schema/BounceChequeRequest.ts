/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BounceChequeRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BounceChequeRequest = /*#__PURE__*/ z
	.object({
		on: z.string().optional(),
		reason: z.enum([
			'insufficient_funds',
			'exceeds_arrangement',
			'payment_stopped',
			'account_closed',
			'signature_mismatch',
			'technical'
		]),
		memo_received_on: z.string().optional(),
		bank_charge_paise: z.number().int().gte(0).optional(),
		customer_charge_paise: z.number().int().gte(0).optional(),
		charged_order_id: z.string().uuid().optional()
	})
	.passthrough();
