/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SearchResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { SearchPersonHit } from './SearchPersonHit';
import { SearchTenantHit } from './SearchTenantHit';

export const SearchResponse = /*#__PURE__*/ z
	.object({
		persons: z.array(SearchPersonHit),
		tenants: z.array(SearchTenantHit),
		has_partial: z.boolean()
	})
	.passthrough();
