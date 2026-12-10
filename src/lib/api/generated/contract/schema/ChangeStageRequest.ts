/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChangeStageRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ChangeStageRequest = /*#__PURE__*/ z
	.object({
		new_stage: /*#__PURE__*/ z.enum(['new', 'contacted', 'interested', 'negotiation']),
		reason: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
