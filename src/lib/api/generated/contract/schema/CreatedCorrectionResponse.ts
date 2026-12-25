/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreatedCorrectionResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreatedCorrectionResponse = /*#__PURE__*/ z
	.object({ id: /*#__PURE__*/ z.string().uuid() })
	.passthrough();
