/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseChallanLineRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseChallanLineRequest = /*#__PURE__*/ z
	.object({
		material_id: z.string().uuid(),
		qty_sent: z.number().int().gte(1),
		value_paise: z.number().int().gte(0).optional()
	})
	.passthrough();
