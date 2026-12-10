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
		tenants: /*#__PURE__*/ z.array(TenantDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		status_counts: /*#__PURE__*/ z
			.object({
				active: /*#__PURE__*/ z.number().int(),
				suspended: /*#__PURE__*/ z.number().int(),
				pending: /*#__PURE__*/ z.number().int()
			})
			.passthrough()
			.optional()
	})
	.passthrough();
