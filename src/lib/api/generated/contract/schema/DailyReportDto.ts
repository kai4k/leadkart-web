/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DailyReportDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PeopleDayCounts } from './PeopleDayCounts';
import { ReportDecisionDto } from './ReportDecisionDto';

export const DailyReportDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		membership_id: /*#__PURE__*/ z.string().uuid(),
		member_name: /*#__PURE__*/ z.string(),
		business_date: /*#__PURE__*/ z.string(),
		notes: /*#__PURE__*/ z.string(),
		plan: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.string(),
		submitted_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullish(),
		counts: /*#__PURE__*/ PeopleDayCounts.nullable(),
		counts_unavailable: /*#__PURE__*/ z.boolean().optional(),
		reviews: /*#__PURE__*/ z.array(ReportDecisionDto),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
