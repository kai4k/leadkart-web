/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MemberScorecard` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ActivityMetrics } from './ActivityMetrics';
import { PeriodRange } from './PeriodRange';

export const MemberScorecard = /*#__PURE__*/ z
	.object({
		from: /*#__PURE__*/ z.string(),
		to: /*#__PURE__*/ z.string(),
		compare_period: /*#__PURE__*/ PeriodRange.optional(),
		basis: /*#__PURE__*/ z.string(),
		member: /*#__PURE__*/ z
			.object({
				membership_id: /*#__PURE__*/ z.string(),
				name: /*#__PURE__*/ z.string(),
				active: /*#__PURE__*/ z.boolean(),
				left: /*#__PURE__*/ z.boolean()
			})
			.passthrough(),
		metrics: ActivityMetrics,
		compare: /*#__PURE__*/ ActivityMetrics.optional(),
		sales_target_paise: /*#__PURE__*/ z.number().int().optional(),
		activity_targets: /*#__PURE__*/ z.record(
			/*#__PURE__*/ z.string(),
			/*#__PURE__*/ z.number().int()
		),
		achieved_bps: /*#__PURE__*/ z.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.number().int()),
		open_overdue_follow_ups: /*#__PURE__*/ z.number().int(),
		series: /*#__PURE__*/ z
			.object({
				bucket: /*#__PURE__*/ z.string(),
				points: /*#__PURE__*/ z.array(
					/*#__PURE__*/ z
						.object({
							start: /*#__PURE__*/ z.string(),
							calls: /*#__PURE__*/ z.number().int(),
							connected: /*#__PURE__*/ z.number().int(),
							net_invoiced_paise: /*#__PURE__*/ z.number().int(),
							collected_paise: /*#__PURE__*/ z.number().int(),
							orders: /*#__PURE__*/ z.number().int(),
							leads_converted: /*#__PURE__*/ z.number().int()
						})
						.passthrough()
				)
			})
			.passthrough()
	})
	.passthrough();
