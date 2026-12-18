/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkChangeTemperatureRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkChangeTemperatureRequest = /*#__PURE__*/ z
	.object({
		lead_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()).min(1).max(200),
		temperature: /*#__PURE__*/ z.enum(['hot', 'warm', 'cold', 'dead'])
	})
	.passthrough();
