/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ActivateUsersResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ActivatedUserDto } from './ActivatedUserDto';
import { SkippedUserDto } from './SkippedUserDto';

export const ActivateUsersResponse = /*#__PURE__*/ z
	.object({
		activated: z.array(ActivatedUserDto),
		skipped: z.array(SkippedUserDto),
		remaining: z.number().int().gte(0),
		not_allowed: z.number().int().gte(0)
	})
	.passthrough();
