/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PeriodRange` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PeriodRange = /*#__PURE__*/ z
	.object({ from: /*#__PURE__*/ z.string(), to: /*#__PURE__*/ z.string() })
	.passthrough();
