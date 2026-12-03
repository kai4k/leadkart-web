/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyScheduleClassesDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyScheduleClassDto } from './CompanyScheduleClassDto';
import { StatusCounts } from './StatusCounts';

export const CompanyScheduleClassesDto = /*#__PURE__*/ z
	.object({
		policy_version: z.number().int(),
		mode: z.enum(['off', 'optional', 'required']).optional(),
		items: z.array(CompanyScheduleClassDto),
		class: CompanyScheduleClassDto.optional(),
		status_counts: StatusCounts.optional()
	})
	.passthrough();
