/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BankAccountDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BankAccountDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		name: z.string(),
		bank: z.string(),
		branch: z.string(),
		ifsc: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/),
		account_number_masked: z.string(),
		active: z.boolean(),
		label: z.string(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
