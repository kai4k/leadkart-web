/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SignInDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SignInDto = /*#__PURE__*/ z
	.object({ signed_in_at: /*#__PURE__*/ z.string().datetime({ offset: true }) })
	.passthrough();
