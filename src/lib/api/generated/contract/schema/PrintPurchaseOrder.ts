/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintPurchaseOrder` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintParty } from './PrintParty';
import { PrintPurchaseOrderLine } from './PrintPurchaseOrderLine';
import { PrintSheet } from './PrintSheet';

export const PrintPurchaseOrder = /*#__PURE__*/ PrintSheet.and(
	/*#__PURE__*/ z
		.object({
			supplier: PrintParty,
			deliver_to: PrintParty,
			expected_on: /*#__PURE__*/ z.string(),
			notes: /*#__PURE__*/ z.string(),
			lines: /*#__PURE__*/ z.array(PrintPurchaseOrderLine).optional(),
			taxable_paise: /*#__PURE__*/ z.number().int(),
			tax_paise: /*#__PURE__*/ z.number().int(),
			total_paise: /*#__PURE__*/ z.number().int()
		})
		.passthrough()
);
