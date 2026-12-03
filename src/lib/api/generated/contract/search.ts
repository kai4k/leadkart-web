/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `search` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const SearchPersonHit = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		email: z.string(),
		first_name: z.string(),
		last_name: z.string(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const SearchTenantHit = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		slug: z.string(),
		legal_name: z.string(),
		display_name: z.string(),
		status: z.string(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const SearchResponse = /*#__PURE__*/ z
	.object({
		persons: z.array(SearchPersonHit),
		tenants: z.array(SearchTenantHit),
		has_partial: z.boolean()
	})
	.passthrough();

export { ErrorResponse };
