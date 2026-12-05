/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PatchCompanySettingsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PatchCompanySettingsRequest = /*#__PURE__*/ z
	.object({
		expected_version: z.number().int().gte(0),
		reason: z.string().max(500).optional(),
		changes: z.record(z.string(), z.object({}).partial().passthrough())
	})
	.passthrough();
