/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReplaceUserPermissionOverridesRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReplaceUserPermissionOverridesRequest = /*#__PURE__*/ z
	.object({
		granted: z.array(z.string()),
		revoked: z.array(z.string()),
		overrides_version: z.string().min(1)
	})
	.passthrough();
