/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AddCampaignLeadsResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const AddCampaignLeadsResponse = /*#__PURE__*/ z
	.object({ added: /*#__PURE__*/ z.number().int() })
	.passthrough();
