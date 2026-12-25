/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TeamTodayResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { TeamRowDto } from './TeamRowDto';
import { TeamSummaryDto } from './TeamSummaryDto';

export const TeamTodayResponse = /*#__PURE__*/ z
	.object({
		date: /*#__PURE__*/ z.string(),
		summary: TeamSummaryDto,
		items: /*#__PURE__*/ z.array(TeamRowDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		counts_unavailable: /*#__PURE__*/ z.boolean().optional()
	})
	.passthrough();
