/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SearchTenantHit` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SearchTenantHit = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		slug: /*#__PURE__*/ z.string(),
		legal_name: /*#__PURE__*/ z.string(),
		display_name: /*#__PURE__*/ z.string(),
		status: /*#__PURE__*/ z.string(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
