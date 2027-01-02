/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CampaignResultsDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CampaignResultsDto = /*#__PURE__*/ z
	.object({
		targets: /*#__PURE__*/ z.number().int(),
		called: /*#__PURE__*/ z.number().int(),
		converted: /*#__PURE__*/ z.number().int(),
		lost: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
