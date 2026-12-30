/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintCustomerStatement` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintBalance } from './PrintBalance';
import { PrintParty } from './PrintParty';
import { PrintSheet } from './PrintSheet';
import { PrintStatementBill } from './PrintStatementBill';
import { PrintStatementRow } from './PrintStatementRow';

export const PrintCustomerStatement = /*#__PURE__*/ PrintSheet.and(
	/*#__PURE__*/ z
		.object({
			customer: PrintParty,
			from: /*#__PURE__*/ z.string(),
			to: /*#__PURE__*/ z.string(),
			opening: PrintBalance,
			closing: PrintBalance,
			total_debit_paise: /*#__PURE__*/ z.number().int(),
			total_credit_paise: /*#__PURE__*/ z.number().int(),
			rows: /*#__PURE__*/ z.array(PrintStatementRow).optional(),
			bills: /*#__PURE__*/ z.array(PrintStatementBill).optional()
		})
		.passthrough()
);
