/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateTenantStatutoryRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateTenantStatutoryRequest = /*#__PURE__*/ z
	.object({
		gst_number: z.string(),
		pan_number: z.string(),
		drug_licence_number: z.string(),
		expected_version: z.number().int().gte(0).optional()
	})
	.passthrough();
