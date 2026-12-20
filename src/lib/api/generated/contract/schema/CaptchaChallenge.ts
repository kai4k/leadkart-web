/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CaptchaChallenge` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CaptchaChallenge = /*#__PURE__*/ z
	.object({
		parameters: /*#__PURE__*/ z
			.object({
				algorithm: /*#__PURE__*/ z.literal('PBKDF2/SHA-256'),
				nonce: /*#__PURE__*/ z.string(),
				salt: /*#__PURE__*/ z.string(),
				cost: /*#__PURE__*/ z.number().int(),
				keyLength: /*#__PURE__*/ z.number().int(),
				keyPrefix: /*#__PURE__*/ z.string(),
				keySignature: /*#__PURE__*/ z.string(),
				expiresAt: /*#__PURE__*/ z.number().int()
			})
			.passthrough(),
		signature: /*#__PURE__*/ z.string()
	})
	.passthrough();
