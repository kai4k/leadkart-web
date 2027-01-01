/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeComplaintRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ChequeComplaintRequest = /*#__PURE__*/ z
	.object({ filed_on: /*#__PURE__*/ z.string() })
	.partial()
	.passthrough();
