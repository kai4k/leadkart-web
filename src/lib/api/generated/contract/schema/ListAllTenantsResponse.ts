/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListAllTenantsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { TenantDto } from './TenantDto';

export const ListAllTenantsResponse = /*#__PURE__*/ z
	.object({
		tenants: z.array(TenantDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional(),
		status_counts: z
			.object({ active: z.number().int(), suspended: z.number().int(), pending: z.number().int() })
			.passthrough()
			.optional()
	})
	.passthrough();
