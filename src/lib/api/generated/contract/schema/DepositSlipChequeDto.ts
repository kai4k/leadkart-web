/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DepositSlipChequeDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DepositSlipChequeDto = /*#__PURE__*/ z
	.object({
		cheque_id: z.string().uuid(),
		number: z.string(),
		drawee_bank: z.string(),
		drawer_name: z.string(),
		cheque_date: z.string(),
		state: z.enum(['in_hand', 'deposited', 'cleared', 'bounced', 'returned', 'settled']),
		amount_paise: z.number().int()
	})
	.passthrough();
