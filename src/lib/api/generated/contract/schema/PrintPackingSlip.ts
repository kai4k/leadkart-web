/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintPackingSlip` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintParty } from './PrintParty';
import { PrintSheet } from './PrintSheet';
import { PrintSlipLine } from './PrintSlipLine';

export const PrintPackingSlip = /*#__PURE__*/ PrintSheet.and(
	/*#__PURE__*/ z
		.object({
			ship_to: PrintParty,
			order_number: /*#__PURE__*/ z.string(),
			invoice_number: /*#__PURE__*/ z.string(),
			lines: /*#__PURE__*/ z.array(PrintSlipLine).optional(),
			boxes: /*#__PURE__*/ z.number().int(),
			weight_grams: /*#__PURE__*/ z.number().int(),
			carrier: /*#__PURE__*/ z.string(),
			docket: /*#__PURE__*/ z.string(),
			dispatched_on: /*#__PURE__*/ z.string()
		})
		.passthrough()
);
