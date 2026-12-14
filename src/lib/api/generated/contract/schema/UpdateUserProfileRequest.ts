/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateUserProfileRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateUserProfileRequest = /*#__PURE__*/ z
	.object({
		designation: /*#__PURE__*/ z.string().max(120),
		department: /*#__PURE__*/ z.string().max(120),
		status_message: /*#__PURE__*/ z.string().max(280),
		mobile: /*#__PURE__*/ z.string().nullish()
	})
	.passthrough();
