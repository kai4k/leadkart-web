/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintBankAccount` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintBankAccount = /*#__PURE__*/ z
	.object({
		name: /*#__PURE__*/ z.string(),
		bank: /*#__PURE__*/ z.string(),
		branch: /*#__PURE__*/ z.string(),
		ifsc: /*#__PURE__*/ z.string(),
		account_number: /*#__PURE__*/ z.string()
	})
	.passthrough();
