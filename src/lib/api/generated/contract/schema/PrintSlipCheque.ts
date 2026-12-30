/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintSlipCheque` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintSlipCheque = /*#__PURE__*/ z
	.object({
		number: /*#__PURE__*/ z.string(),
		drawee_bank: /*#__PURE__*/ z.string(),
		drawer_name: /*#__PURE__*/ z.string(),
		amount_paise: /*#__PURE__*/ z.number().int(),
		on: /*#__PURE__*/ z.string()
	})
	.passthrough();
