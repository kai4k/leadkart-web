/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintInvoice` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintLine } from './PrintLine';
import { PrintParty } from './PrintParty';
import { PrintSheet } from './PrintSheet';
import { PrintTaxRow } from './PrintTaxRow';
import { PrintTerms } from './PrintTerms';
import { PrintTotals } from './PrintTotals';

export const PrintInvoice = /*#__PURE__*/ PrintSheet.and(
	/*#__PURE__*/ z
		.object({
			bill_to: PrintParty,
			ship_to: PrintParty,
			due_on: /*#__PURE__*/ z.string(),
			terms_days: /*#__PURE__*/ z.number().int(),
			place_of_supply: /*#__PURE__*/ z.string(),
			place_name: /*#__PURE__*/ z.string(),
			lines: /*#__PURE__*/ z.array(PrintLine).optional(),
			tax_rows: /*#__PURE__*/ z.array(PrintTaxRow).optional(),
			totals: PrintTotals,
			terms: PrintTerms
		})
		.passthrough()
);
