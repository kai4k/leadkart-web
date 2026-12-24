/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DashboardResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DashboardResponse = /*#__PURE__*/ z
	.object({
		today: /*#__PURE__*/ z.number().int().gte(0),
		upcoming: /*#__PURE__*/ z.number().int().gte(0),
		overdue: /*#__PURE__*/ z.number().int().gte(0),
		completed_today: /*#__PURE__*/ z.number().int().gte(0),
		total_pending: /*#__PURE__*/ z.number().int().gte(0),
		total_in_progress: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
