/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PatchCompanySettingsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PatchCompanySettingsRequest = /*#__PURE__*/ z
	.object({
		expected_version: /*#__PURE__*/ z.number().int().gte(0),
		reason: /*#__PURE__*/ z.string().max(500).optional(),
		changes: /*#__PURE__*/ z.record(
			/*#__PURE__*/ z.string(),
			/*#__PURE__*/ z.object({}).partial().passthrough()
		)
	})
	.passthrough();
