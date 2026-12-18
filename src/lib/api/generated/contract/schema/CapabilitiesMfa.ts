/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CapabilitiesMfa` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CapabilitiesMfa = /*#__PURE__*/ z
	.object({
		required: /*#__PURE__*/ z.boolean(),
		enrolled: /*#__PURE__*/ z.boolean(),
		step_up_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable()
	})
	.passthrough();
