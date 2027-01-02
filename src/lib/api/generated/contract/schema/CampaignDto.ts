/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CampaignDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CampaignDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string(),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		closed_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
