/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintReceipt` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintApplication } from './PrintApplication';
import { PrintParty } from './PrintParty';
import { PrintSheet } from './PrintSheet';

export const PrintReceipt = /*#__PURE__*/ PrintSheet.and(
	/*#__PURE__*/ z
		.object({
			customer: PrintParty,
			amount_paise: /*#__PURE__*/ z.number().int(),
			method: /*#__PURE__*/ z.string(),
			reference: /*#__PURE__*/ z.string(),
			applications: /*#__PURE__*/ z.array(PrintApplication).optional(),
			on_account_paise: /*#__PURE__*/ z.number().int(),
			order_number: /*#__PURE__*/ z.string()
		})
		.passthrough()
);
