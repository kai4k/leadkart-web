/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeAllocationDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ChequeAllocationDto = /*#__PURE__*/ z
	.object({
		order_id: /*#__PURE__*/ z.string().uuid(),
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		order_number: /*#__PURE__*/ z.string().optional(),
		invoice_number: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
