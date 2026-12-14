/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `StatusCounts` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const StatusCounts = /*#__PURE__*/ z
	.object({ active: /*#__PURE__*/ z.number().int(), inactive: /*#__PURE__*/ z.number().int() })
	.passthrough();
