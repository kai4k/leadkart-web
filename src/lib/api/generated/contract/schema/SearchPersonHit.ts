/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SearchPersonHit` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SearchPersonHit = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		email: /*#__PURE__*/ z.string(),
		first_name: /*#__PURE__*/ z.string(),
		last_name: /*#__PURE__*/ z.string(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
