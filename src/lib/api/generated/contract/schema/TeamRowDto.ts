/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TeamRowDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PeopleDayCounts } from './PeopleDayCounts';
import { RegisterMemberDto } from './RegisterMemberDto';
import { TeamTasksDto } from './TeamTasksDto';

export const TeamRowDto = /*#__PURE__*/ z
	.object({
		member: RegisterMemberDto,
		status: /*#__PURE__*/ z.string(),
		started_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullish(),
		ended_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullish(),
		worked_minutes: /*#__PURE__*/ z.number().int(),
		report_state: /*#__PURE__*/ z.string().optional(),
		counts: /*#__PURE__*/ PeopleDayCounts.nullable(),
		tasks: TeamTasksDto
	})
	.passthrough();
