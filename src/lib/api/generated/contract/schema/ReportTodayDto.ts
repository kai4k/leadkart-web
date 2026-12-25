/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReportTodayDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { DailyReportDto } from './DailyReportDto';
import { PeopleDayCounts } from './PeopleDayCounts';

export const ReportTodayDto = /*#__PURE__*/ z
	.object({
		business_date: /*#__PURE__*/ z.string(),
		report_mode: /*#__PURE__*/ z.string(),
		due_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullish(),
		report: /*#__PURE__*/ DailyReportDto.nullable(),
		counts: /*#__PURE__*/ PeopleDayCounts.nullable(),
		counts_unavailable: /*#__PURE__*/ z.boolean().optional()
	})
	.passthrough();
