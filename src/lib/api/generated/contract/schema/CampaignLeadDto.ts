/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CampaignLeadDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CampaignLeadDto = /*#__PURE__*/ z
	.object({
		lead_id: /*#__PURE__*/ z.string().uuid(),
		contact_name: /*#__PURE__*/ z.string(),
		phone_e164: /*#__PURE__*/ z.string().optional(),
		city: /*#__PURE__*/ z.string().optional(),
		stage: /*#__PURE__*/ z.string(),
		added_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		called: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
