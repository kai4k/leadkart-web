/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListCampaignLeadsResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { CampaignLeadDto } from './CampaignLeadDto';

export const ListCampaignLeadsResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(CampaignLeadDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
