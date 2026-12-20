/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreatedDrugLicenceResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreatedDrugLicenceResponse = /*#__PURE__*/ z
	.object({ id: /*#__PURE__*/ z.string().uuid() })
	.passthrough();
