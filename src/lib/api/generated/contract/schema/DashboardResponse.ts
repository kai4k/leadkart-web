/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DashboardResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DashboardResponse = /*#__PURE__*/ z
	.object({
		today: z.number().int().gte(0),
		upcoming: z.number().int().gte(0),
		overdue: z.number().int().gte(0),
		completed_today: z.number().int().gte(0),
		total_pending: z.number().int().gte(0)
	})
	.passthrough();
