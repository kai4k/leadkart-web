/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SearchPersonHit` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SearchPersonHit = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		email: z.string(),
		first_name: z.string(),
		last_name: z.string(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
