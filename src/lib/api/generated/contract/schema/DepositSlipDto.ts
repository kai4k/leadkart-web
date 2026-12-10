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
		id: /*#__PURE__*/ z.string().uuid(),
		number_display: /*#__PURE__*/ z.string(),
		bank_account_id: /*#__PURE__*/ z.string().uuid(),
		bank_label: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.enum(['draft', 'deposited']),
		deposit_on: /*#__PURE__*/ z.string().nullable(),
		cheque_count: /*#__PURE__*/ z.number().int(),
		total_paise: /*#__PURE__*/ z.number().int(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		cheques: /*#__PURE__*/ z.array(DepositSlipChequeDto).optional()
	})
	.passthrough();
