/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChangeTemperatureRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ChangeTemperatureRequest = /*#__PURE__*/ z
	.object({ new_temperature: /*#__PURE__*/ z.enum(['hot', 'warm', 'cold', 'dead']) })
	.passthrough();
