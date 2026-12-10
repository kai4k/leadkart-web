/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BankAccountDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BankAccountDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string(),
		bank: /*#__PURE__*/ z.string(),
		branch: /*#__PURE__*/ z.string(),
		ifsc: /*#__PURE__*/ z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/),
		account_number_masked: /*#__PURE__*/ z.string(),
		active: /*#__PURE__*/ z.boolean(),
		label: /*#__PURE__*/ z.string(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
