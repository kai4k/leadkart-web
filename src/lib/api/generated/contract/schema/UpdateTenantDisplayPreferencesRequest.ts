/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateTenantDisplayPreferencesRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateTenantDisplayPreferencesRequest = /*#__PURE__*/ z
	.object({
		locale: z.string(),
		time_zone: z.string(),
		date_format: z.string(),
		currency: z.string(),
		expected_version: z.number().int().gte(0).optional()
	})
	.passthrough();
