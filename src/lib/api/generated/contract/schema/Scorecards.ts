/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `Scorecards` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PeriodRange } from './PeriodRange';
import { ScorecardNode } from './ScorecardNode';

export const Scorecards = /*#__PURE__*/ z
	.object({
		from: /*#__PURE__*/ z.string(),
		to: /*#__PURE__*/ z.string(),
		compare_period: /*#__PURE__*/ PeriodRange.optional(),
		basis: /*#__PURE__*/ z.string(),
		spark_bucket: /*#__PURE__*/ z.string(),
		nodes: /*#__PURE__*/ z.array(ScorecardNode)
	})
	.passthrough();
