/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LogMovementResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LogMovementResponse = /*#__PURE__*/ z
	.object({
		movement_id: z.string().uuid(),
		quantity_on_hand_after: z.number().int().gte(0),
		quantity_quarantined_after: z.number().int().gte(0),
		warnings: z.array(z.literal('past_sellable_cutoff'))
	})
	.passthrough();
