/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CallbackWindowDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CallbackWindowDto = /*#__PURE__*/ z
	.object({
		start_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		end_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
