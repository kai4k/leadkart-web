/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `GrantedOverrideDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const GrantedOverrideDto = /*#__PURE__*/ z
	.object({ name: z.string(), expires_at: z.string().datetime({ offset: true }).optional() })
	.passthrough();
