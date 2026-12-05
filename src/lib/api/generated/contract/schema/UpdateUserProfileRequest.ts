/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateUserProfileRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateUserProfileRequest = /*#__PURE__*/ z
	.object({
		designation: z.string().max(120),
		department: z.string().max(120),
		status_message: z.string().max(280)
	})
	.passthrough();
