/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReactivateUserResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReactivateUserResponse = /*#__PURE__*/ z
	.object({
		temporary_password: /*#__PURE__*/ z.string().min(16).optional(),
		person_existed: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
