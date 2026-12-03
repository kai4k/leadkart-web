/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DepositSlipDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { DepositSlipChequeDto } from './DepositSlipChequeDto';

export const DepositSlipDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number_display: z.string(),
		bank_account_id: z.string().uuid(),
		bank_label: z.string(),
		state: z.enum(['draft', 'deposited']),
		deposit_on: z.string().nullable(),
		cheque_count: z.number().int(),
		total_paise: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true }),
		cheques: z.array(DepositSlipChequeDto).optional()
	})
	.passthrough();
