/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PeopleDayCounts` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PeopleDayCounts = /*#__PURE__*/ z
	.object({
		calls: /*#__PURE__*/ z.number().int(),
		calls_connected: /*#__PURE__*/ z.number().int(),
		leads_touched: /*#__PURE__*/ z.number().int(),
		leads_converted: /*#__PURE__*/ z.number().int(),
		follow_ups_due: /*#__PURE__*/ z.number().int(),
		follow_ups_on_time: /*#__PURE__*/ z.number().int(),
		follow_ups_late: /*#__PURE__*/ z.number().int(),
		follow_ups_missed: /*#__PURE__*/ z.number().int(),
		open_overdue_follow_ups: /*#__PURE__*/ z.number().int(),
		quotations: /*#__PURE__*/ z.number().int(),
		orders: /*#__PURE__*/ z.number().int(),
		orders_paise: /*#__PURE__*/ z.number().int(),
		collected_paise: /*#__PURE__*/ z.number().int(),
		tasks_completed: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
