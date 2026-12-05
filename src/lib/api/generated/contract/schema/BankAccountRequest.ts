/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BankAccountRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BankAccountRequest = /*#__PURE__*/ z
	.object({
		name: z.string().min(1).max(100),
		bank: z.string().min(1).max(100),
		branch: z.string().max(100).optional(),
		ifsc: z.string().regex(/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/),
		account_number: z.string().regex(/^[0-9]{6,20}$/)
	})
	.passthrough();
