/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RevokeAllSessionsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RevokeAllSessionsResponse = /*#__PURE__*/ z
	.object({ revoked_count: /*#__PURE__*/ z.number().int() })
	.passthrough();
