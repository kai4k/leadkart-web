/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SalesTargetsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { SalesTargetNode } from './SalesTargetNode';

export const SalesTargetsResponse = /*#__PURE__*/ z
	.object({
		basis: z.enum(['billed', 'booked']),
		from: z.string(),
		to: z.string(),
		as_of: z.string().datetime({ offset: true }),
		current_period: z.string(),
		current_day: z.number().int().gte(1).lte(31),
		may_edit_past: z.boolean(),
		nodes: z.array(SalesTargetNode)
	})
	.passthrough();
