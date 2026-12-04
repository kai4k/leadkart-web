/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SearchTenantHit` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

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
