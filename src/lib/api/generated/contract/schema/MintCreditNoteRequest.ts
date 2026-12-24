/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MintCreditNoteRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CreditNoteReturnDto } from './CreditNoteReturnDto';

export const MintCreditNoteRequest = /*#__PURE__*/ z
	.object({
		reason: /*#__PURE__*/ z.string().min(1),
		lines: /*#__PURE__*/ z
			.array(
				/*#__PURE__*/ z
					.object({
						line: /*#__PURE__*/ z.number().int().gte(0),
						taxable_value_paise: /*#__PURE__*/ z.number().int().gte(1).optional(),
						returns: /*#__PURE__*/ z.array(CreditNoteReturnDto).optional()
					})
					.passthrough()
			)
			.min(1)
	})
	.passthrough();
