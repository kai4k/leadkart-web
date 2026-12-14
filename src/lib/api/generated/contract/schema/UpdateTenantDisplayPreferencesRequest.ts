/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateTenantDisplayPreferencesRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateTenantDisplayPreferencesRequest = /*#__PURE__*/ z
	.object({
		locale: /*#__PURE__*/ z.string(),
		time_zone: /*#__PURE__*/ z.string(),
		date_format: /*#__PURE__*/ z.string(),
		currency: /*#__PURE__*/ z.string(),
		expected_version: /*#__PURE__*/ z.number().int().gte(0).optional()
	})
	.passthrough();
