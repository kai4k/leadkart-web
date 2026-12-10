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
		basis: /*#__PURE__*/ z.enum(['billed', 'booked']),
		from: /*#__PURE__*/ z.string(),
		to: /*#__PURE__*/ z.string(),
		as_of: /*#__PURE__*/ z.string().datetime({ offset: true }),
		current_period: /*#__PURE__*/ z.string(),
		current_day: /*#__PURE__*/ z.number().int().gte(1).lte(31),
		may_edit_past: /*#__PURE__*/ z.boolean(),
		nodes: /*#__PURE__*/ z.array(SalesTargetNode)
	})
	.passthrough();
