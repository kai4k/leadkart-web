/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LoginRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LoginRequest = /*#__PURE__*/ z
	.object({
		email: /*#__PURE__*/ z.string().email(),
		password: /*#__PURE__*/ z.string(),
		device_label: /*#__PURE__*/ z.string().optional(),
		captcha: /*#__PURE__*/ z.string().max(4096).optional()
	})
	.passthrough();
