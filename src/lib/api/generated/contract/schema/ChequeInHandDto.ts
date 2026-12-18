/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeInHandDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ChequeInHandDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string(),
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		status: /*#__PURE__*/ z.enum(['in_hand', 'deposited'])
	})
	.passthrough();
