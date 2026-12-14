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
		tenants_total: /*#__PURE__*/ z.number().int(),
		tenants_active: /*#__PURE__*/ z.number().int(),
		tenants_suspended: /*#__PURE__*/ z.number().int(),
		persons_total: /*#__PURE__*/ z.number().int(),
		memberships_active: /*#__PURE__*/ z.number().int(),
		email_change_requests_pending: /*#__PURE__*/ z.number().int(),
		deltas: /*#__PURE__*/ PlatformStatsDeltas.optional()
	})
	.passthrough();
