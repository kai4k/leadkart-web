/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OrderDispatchGateDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const OrderDispatchGateDto = /*#__PURE__*/ z
	.object({
		rule: /*#__PURE__*/ z.enum(['none', 'advance_met', 'full_payment']),
		met: /*#__PURE__*/ z.boolean(),
		needed_paise: /*#__PURE__*/ z.number().int().gte(0),
		counted_paise: /*#__PURE__*/ z.number().int().gte(0),
		cheques_in_hand_paise: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
