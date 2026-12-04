/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeReturnDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ChequeReturnDto = /*#__PURE__*/ z
	.object({
		presentation: z.number().int().gte(1),
		reason: z.enum([
			'insufficient_funds',
			'exceeds_arrangement',
			'payment_stopped',
			'account_closed',
			'signature_mismatch',
			'technical'
		]),
		s138_eligible: z.boolean(),
		memo_received_on: z.string(),
		bank_charge_paise: z.number().int(),
		customer_charge_paise: z.number().int(),
		charged_order_id: z.union([z.string(), z.null()]),
		notice_sent_on: z.union([z.string(), z.null()]),
		notice_served_on: z.union([z.string(), z.null()]),
		settled_on: z.union([z.string(), z.null()]),
		complaint_filed_on: z.union([z.string(), z.null()])
	})
	.passthrough();
