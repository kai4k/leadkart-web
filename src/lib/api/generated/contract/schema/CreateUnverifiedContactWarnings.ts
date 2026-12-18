/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateUnverifiedContactWarnings` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateUnverifiedContactWarnings = /*#__PURE__*/ z
	.object({ warnings: /*#__PURE__*/ z.array(/*#__PURE__*/ z.literal('previously_rejected')) })
	.passthrough();
