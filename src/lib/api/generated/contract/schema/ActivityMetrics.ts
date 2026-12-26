/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ActivityMetrics` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ActivityMetrics = /*#__PURE__*/ z
	.object({
		sales_paise: /*#__PURE__*/ z.number().int(),
		calls: /*#__PURE__*/ z.number().int(),
		connected: /*#__PURE__*/ z.number().int(),
		leads_touched: /*#__PURE__*/ z.number().int(),
		leads_converted: /*#__PURE__*/ z.number().int(),
		followups_due: /*#__PURE__*/ z.number().int(),
		followups_on_time: /*#__PURE__*/ z.number().int(),
		followups_late: /*#__PURE__*/ z.number().int(),
		followups_missed: /*#__PURE__*/ z.number().int(),
		quotations: /*#__PURE__*/ z.number().int(),
		orders: /*#__PURE__*/ z.number().int(),
		orders_paise: /*#__PURE__*/ z.number().int(),
		invoiced_paise: /*#__PURE__*/ z.number().int(),
		credited_paise: /*#__PURE__*/ z.number().int(),
		net_invoiced_paise: /*#__PURE__*/ z.number().int(),
		collected_paise: /*#__PURE__*/ z.number().int(),
		new_customers: /*#__PURE__*/ z.number().int(),
		tasks_completed: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
