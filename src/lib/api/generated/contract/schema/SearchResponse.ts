/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SearchResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { SearchPersonHit } from './SearchPersonHit';
import { SearchTenantHit } from './SearchTenantHit';

export const SearchResponse = /*#__PURE__*/ z
	.object({
		persons_has_more: /*#__PURE__*/ z.boolean(),
		tenants_has_more: /*#__PURE__*/ z.boolean(),
		persons: /*#__PURE__*/ z.array(SearchPersonHit),
		tenants: /*#__PURE__*/ z.array(SearchTenantHit),
		has_partial: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
