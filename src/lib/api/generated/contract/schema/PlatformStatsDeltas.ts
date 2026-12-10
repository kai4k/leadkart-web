/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PlatformStatsDeltas` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PlatformStatsDeltas = /*#__PURE__*/ z
	.object({
		window: /*#__PURE__*/ z.enum(['24h', '7d', '30d']),
		tenants_total: /*#__PURE__*/ z.number().int(),
		tenants_active: /*#__PURE__*/ z.number().int(),
		persons_total: /*#__PURE__*/ z.number().int(),
		memberships_active: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
