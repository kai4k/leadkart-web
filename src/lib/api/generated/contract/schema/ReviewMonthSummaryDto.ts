/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReviewMonthSummaryDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MonthTotalsDto } from './MonthTotalsDto';
import { PeopleDayCounts } from './PeopleDayCounts';
import { ReportTallyDto } from './ReportTallyDto';

export const ReviewMonthSummaryDto = /*#__PURE__*/ z
	.object({
		month: /*#__PURE__*/ z.string(),
		attendance: MonthTotalsDto,
		reports: ReportTallyDto,
		counts: /*#__PURE__*/ PeopleDayCounts.nullable(),
		counts_unavailable: /*#__PURE__*/ z.boolean().optional()
	})
	.passthrough();
