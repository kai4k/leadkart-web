/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReviewBoardResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ReviewBoardRowDto } from './ReviewBoardRowDto';

export const ReviewBoardResponse = /*#__PURE__*/ z
	.object({
		month: /*#__PURE__*/ z.string(),
		items: /*#__PURE__*/ z.array(ReviewBoardRowDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
