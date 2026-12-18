/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MeMfaResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MeMfaResponse = /*#__PURE__*/ z
	.object({
		required: /*#__PURE__*/ z.boolean(),
		enrolled: /*#__PURE__*/ z.boolean(),
		confirmed_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable(),
		recovery_codes_left: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
