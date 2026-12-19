/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OrderAdvanceDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const OrderAdvanceDto = /*#__PURE__*/ z
	.object({
		mode: /*#__PURE__*/ z.enum(['none', 'any_amount', 'percent', 'fixed']),
		required_paise: /*#__PURE__*/ z.number().int().gte(0),
		paid_paise: /*#__PURE__*/ z.number().int().gte(0),
		met: /*#__PURE__*/ z.boolean(),
		waived: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
