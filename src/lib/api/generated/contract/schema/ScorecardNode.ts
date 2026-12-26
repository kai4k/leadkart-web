/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ScorecardNode` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ActivityMetrics } from './ActivityMetrics';
import { Performance } from './Performance';

export const ScorecardNode = /*#__PURE__*/ z
	.object({
		membership_id: /*#__PURE__*/ z.string(),
		person_id: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string(),
		reports_to: /*#__PURE__*/ z.string().optional(),
		depth: /*#__PURE__*/ z.number().int(),
		active: /*#__PURE__*/ z.boolean(),
		left: /*#__PURE__*/ z.boolean(),
		own: ActivityMetrics,
		team: ActivityMetrics,
		compare_own: /*#__PURE__*/ ActivityMetrics.optional(),
		compare_team: /*#__PURE__*/ ActivityMetrics.optional(),
		own_performance: Performance,
		team_performance: Performance
	})
	.passthrough();
