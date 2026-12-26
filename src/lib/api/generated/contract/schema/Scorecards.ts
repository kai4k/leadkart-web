/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `Scorecards` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MonthRange } from './MonthRange';
import { PeriodRange } from './PeriodRange';
import { SalesBasis } from './SalesBasis';
import { ScorecardNode } from './ScorecardNode';

export const Scorecards = /*#__PURE__*/ z
	.object({
		from: /*#__PURE__*/ z.string(),
		to: /*#__PURE__*/ z.string(),
		through: /*#__PURE__*/ z.string().optional(),
		compare_period: /*#__PURE__*/ PeriodRange.optional(),
		basis: SalesBasis,
		spark_bucket: /*#__PURE__*/ z.string(),
		nodes: /*#__PURE__*/ z.array(ScorecardNode),
		target_months: /*#__PURE__*/ MonthRange.optional()
	})
	.passthrough();
