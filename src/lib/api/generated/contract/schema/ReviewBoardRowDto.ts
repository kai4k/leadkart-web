/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReviewBoardRowDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { RegisterMemberDto } from './RegisterMemberDto';

export const ReviewBoardRowDto = /*#__PURE__*/ z
	.object({
		member: RegisterMemberDto,
		state: /*#__PURE__*/ z.string(),
		review_id: /*#__PURE__*/ z.string().uuid().optional(),
		rating: /*#__PURE__*/ z.number().int().nullish()
	})
	.passthrough();
