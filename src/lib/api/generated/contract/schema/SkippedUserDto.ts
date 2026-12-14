/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SkippedUserDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SkippedUserDto = /*#__PURE__*/ z
	.object({
		membership_id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string().optional(),
		email: /*#__PURE__*/ z.string().email().optional(),
		code: /*#__PURE__*/ z.enum([
			'not_inactive',
			'left',
			'not_found',
			'insufficient_rank',
			'forbidden',
			'changed'
		])
	})
	.passthrough();
