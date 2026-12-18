/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreatedNumberResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreatedNumberResponse = /*#__PURE__*/ z
	.object({ id: /*#__PURE__*/ z.string().uuid(), number: /*#__PURE__*/ z.string() })
	.passthrough();
