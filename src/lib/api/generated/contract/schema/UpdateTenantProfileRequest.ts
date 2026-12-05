/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateTenantProfileRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateTenantProfileRequest = /*#__PURE__*/ z
	.object({
		legal_name: z.string().max(200),
		display_name: z.string().max(200),
		expected_version: z.number().int().gte(0).optional()
	})
	.passthrough();
