/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ActivateUsersRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ActivateUsersRequest = /*#__PURE__*/ z
	.object({
		membership_ids: /*#__PURE__*/ z
			.array(/*#__PURE__*/ z.string().uuid())
			.min(1)
			.max(50)
			.nullable(),
		all_inactive: /*#__PURE__*/ z.boolean().default(false),
		reason: /*#__PURE__*/ z.string().max(500)
	})
	.partial()
	.passthrough();
