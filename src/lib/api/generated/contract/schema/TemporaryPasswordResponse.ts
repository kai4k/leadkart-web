/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TemporaryPasswordResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TemporaryPasswordResponse = /*#__PURE__*/ z
	.object({
		temporary_password: /*#__PURE__*/ z.string().min(16),
		must_change_password: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
