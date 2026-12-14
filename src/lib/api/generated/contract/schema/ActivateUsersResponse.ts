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
		activated: /*#__PURE__*/ z.array(ActivatedUserDto),
		skipped: /*#__PURE__*/ z.array(SkippedUserDto),
		remaining: /*#__PURE__*/ z.number().int().gte(0),
		not_allowed: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
