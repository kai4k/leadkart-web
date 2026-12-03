/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PlatformStatsDeltas` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PlatformStatsDeltas = /*#__PURE__*/ z
	.object({
		window: z.enum(['24h', '7d', '30d']),
		tenants_total: z.number().int(),
		tenants_active: z.number().int(),
		persons_total: z.number().int(),
		memberships_active: z.number().int()
	})
	.passthrough();
