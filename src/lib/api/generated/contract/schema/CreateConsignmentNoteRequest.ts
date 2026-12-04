/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateConsignmentNoteRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateConsignmentNoteRequest = /*#__PURE__*/ z
	.object({
		order_id: z.string().uuid(),
		carrier_name: z.string().min(1).max(200),
		box_count: z.number().int().gte(1),
		weight_grams: z.number().int().gte(1),
		expected_delivery_at: z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
