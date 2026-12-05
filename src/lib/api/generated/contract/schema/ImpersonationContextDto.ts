/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ImpersonationContextDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ImpersonationContextDto = /*#__PURE__*/ z
	.object({ session_id: z.string().uuid(), tenant_display_name: z.string() })
	.passthrough();
