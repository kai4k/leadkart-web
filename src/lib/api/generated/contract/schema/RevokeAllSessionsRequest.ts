/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RevokeAllSessionsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RevokeAllSessionsRequest = /*#__PURE__*/ z
	.object({ except_current: /*#__PURE__*/ z.boolean(), reason: /*#__PURE__*/ z.string() })
	.partial()
	.passthrough();
