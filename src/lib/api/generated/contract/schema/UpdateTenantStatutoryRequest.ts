/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateTenantStatutoryRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateTenantStatutoryRequest = /*#__PURE__*/ z
	.object({
		gst_number: /*#__PURE__*/ z.string(),
		pan_number: /*#__PURE__*/ z.string(),
		drug_licence_number: /*#__PURE__*/ z.string(),
		expected_version: /*#__PURE__*/ z.number().int().gte(0).optional()
	})
	.passthrough();
