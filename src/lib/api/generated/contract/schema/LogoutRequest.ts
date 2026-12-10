/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LogoutRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LogoutRequest = /*#__PURE__*/ z
	.object({ refresh_token: /*#__PURE__*/ z.string(), reason: /*#__PURE__*/ z.string().optional() })
	.passthrough();
