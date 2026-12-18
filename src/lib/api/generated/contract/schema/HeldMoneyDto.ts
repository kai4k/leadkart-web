/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HeldMoneyDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HeldMoneyDto = /*#__PURE__*/ z
	.object({
		amount_paise: /*#__PURE__*/ z.number().int().gte(0),
		receipts: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					id: /*#__PURE__*/ z.string().uuid(),
					number: /*#__PURE__*/ z.string(),
					amount_paise: /*#__PURE__*/ z.number().int().gte(0)
				})
				.passthrough()
		),
		choices: /*#__PURE__*/ z.array(/*#__PURE__*/ z.enum(['keep_as_advance', 'refund'])),
		blocked_by: /*#__PURE__*/ z.enum(['cheques_in_hand', 'receivable_opening']).optional()
	})
	.passthrough();
