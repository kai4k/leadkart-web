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
		has_more: /*#__PURE__*/ z.boolean().optional(),
		policy_version: /*#__PURE__*/ z.number().int(),
		mode: /*#__PURE__*/ z.enum(['off', 'optional', 'required']).optional(),
		items: /*#__PURE__*/ z.array(CompanyScheduleClassDto),
		class: /*#__PURE__*/ CompanyScheduleClassDto.optional(),
		status_counts: /*#__PURE__*/ StatusCounts.optional()
	})
	.passthrough();
