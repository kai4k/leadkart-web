/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PlatformStatsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PlatformStatsDeltas } from './PlatformStatsDeltas';

export const PlatformStatsResponse = /*#__PURE__*/ z
	.object({
		tenants_total: z.number().int(),
		tenants_active: z.number().int(),
		tenants_suspended: z.number().int(),
		persons_total: z.number().int(),
		memberships_active: z.number().int(),
		email_change_requests_pending: z.number().int(),
		deltas: PlatformStatsDeltas.optional()
	})
	.passthrough();
