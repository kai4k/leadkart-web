/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintCreditNote` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintCreditLine } from './PrintCreditLine';
import { PrintParty } from './PrintParty';
import { PrintSheet } from './PrintSheet';
import { PrintTotals } from './PrintTotals';

export const PrintCreditNote = /*#__PURE__*/ PrintSheet.and(
	/*#__PURE__*/ z
		.object({
			bill_to: PrintParty,
			invoice_number: /*#__PURE__*/ z.string(),
			invoice_date: /*#__PURE__*/ z.string(),
			reason: /*#__PURE__*/ z.string(),
			lines: /*#__PURE__*/ z.array(PrintCreditLine).optional(),
			totals: PrintTotals
		})
		.passthrough()
);
