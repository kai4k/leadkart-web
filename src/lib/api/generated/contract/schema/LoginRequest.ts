/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LoginRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LoginRequest = /*#__PURE__*/ z
	.object({ email: z.string().email(), password: z.string(), device_label: z.string().optional() })
	.passthrough();
