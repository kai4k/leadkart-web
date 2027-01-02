/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AddCampaignLeadsRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const AddCampaignLeadsRequest = /*#__PURE__*/ z.object({
	lead_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()).max(200)
});
