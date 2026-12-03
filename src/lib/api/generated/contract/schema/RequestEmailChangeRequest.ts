/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RequestEmailChangeRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RequestEmailChangeRequest = /*#__PURE__*/ z
	.object({ new_email: z.string().email() })
	.passthrough();
