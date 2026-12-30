/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintDebitNote` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintDebitNoteLine } from './PrintDebitNoteLine';
import { PrintParty } from './PrintParty';
import { PrintSheet } from './PrintSheet';
import { PrintTotals } from './PrintTotals';

export const PrintDebitNote = /*#__PURE__*/ PrintSheet.and(
	/*#__PURE__*/ z
		.object({
			supplier: PrintParty,
			bill_number: /*#__PURE__*/ z.string(),
			bill_date: /*#__PURE__*/ z.string(),
			reason: /*#__PURE__*/ z.string(),
			lines: /*#__PURE__*/ z.array(PrintDebitNoteLine).optional(),
			totals: PrintTotals
		})
		.passthrough()
);
