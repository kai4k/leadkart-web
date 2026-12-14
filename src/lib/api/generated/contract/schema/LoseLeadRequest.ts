/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LoseLeadRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LoseLeadRequest = /*#__PURE__*/ z
	.object({ reason: /*#__PURE__*/ z.string() })
	.passthrough();
