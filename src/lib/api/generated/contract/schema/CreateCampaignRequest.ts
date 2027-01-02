/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateCampaignRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CreateCampaignRequest = /*#__PURE__*/ z.object({
	name: /*#__PURE__*/ z.string().max(100)
});
