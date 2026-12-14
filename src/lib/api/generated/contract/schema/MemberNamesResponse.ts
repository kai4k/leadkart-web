/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MemberNamesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MemberNamesResponse = /*#__PURE__*/ z
	.object({
		names: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					id: /*#__PURE__*/ z.string().uuid(),
					display_name: /*#__PURE__*/ z.string(),
					status: /*#__PURE__*/ z.enum(['active', 'inactive', 'left'])
				})
				.passthrough()
		)
	})
	.passthrough();
