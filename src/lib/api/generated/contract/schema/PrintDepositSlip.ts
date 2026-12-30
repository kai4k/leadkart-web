/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintDepositSlip` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintBankAccount } from './PrintBankAccount';
import { PrintSheet } from './PrintSheet';
import { PrintSlipCheque } from './PrintSlipCheque';

export const PrintDepositSlip = /*#__PURE__*/ PrintSheet.and(
	/*#__PURE__*/ z
		.object({
			account: PrintBankAccount,
			cheques: /*#__PURE__*/ z.array(PrintSlipCheque).optional(),
			total_paise: /*#__PURE__*/ z.number().int()
		})
		.passthrough()
);
