/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DepositSlipChequeDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DepositSlipChequeDto = /*#__PURE__*/ z
	.object({
		cheque_id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string(),
		drawee_bank: /*#__PURE__*/ z.string(),
		drawer_name: /*#__PURE__*/ z.string(),
		cheque_date: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.enum([
			'in_hand',
			'deposited',
			'cleared',
			'bounced',
			'returned',
			'settled'
		]),
		amount_paise: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
