/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdatePersonProfileRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdatePersonProfileRequest = /*#__PURE__*/ z
	.object({ first_name: /*#__PURE__*/ z.string(), last_name: /*#__PURE__*/ z.string() })
	.partial()
	.passthrough();
