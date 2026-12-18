/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `QuoteDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const QuoteDto = /*#__PURE__*/ z
	.object({
		pricing_mode: /*#__PURE__*/ z.enum(['complimentary', 'paid']),
		amount_paisa: /*#__PURE__*/ z.number().int(),
		list_price_paisa: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
