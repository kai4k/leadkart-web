/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LoginResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LoginResponse = /*#__PURE__*/ z
	.object({
		access_token: /*#__PURE__*/ z.string(),
		refresh_token: /*#__PURE__*/ z.string(),
		access_token_expires_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		token_type: /*#__PURE__*/ z.literal('Bearer'),
		must_change_password: /*#__PURE__*/ z.boolean(),
		device_token: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
