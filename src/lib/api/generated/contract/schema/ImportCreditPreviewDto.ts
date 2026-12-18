/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ImportCreditPreviewDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ImportCreditPreviewDto = /*#__PURE__*/ z.object({
	fingerprint: /*#__PURE__*/ z.string(),
	totals: /*#__PURE__*/ z.object({
		parties: /*#__PURE__*/ z.number().int(),
		credits: /*#__PURE__*/ z.number().int(),
		bills_settled: /*#__PURE__*/ z.number().int(),
		amount_paise: /*#__PURE__*/ z.number().int(),
		credit_left_paise: /*#__PURE__*/ z.number().int()
	}),
	parties: /*#__PURE__*/ z.array(
		/*#__PURE__*/ z.object({
			party_id: /*#__PURE__*/ z.string().uuid(),
			party_name: /*#__PURE__*/ z.string(),
			amount_paise: /*#__PURE__*/ z.number().int(),
			credit_left_paise: /*#__PURE__*/ z.number().int(),
			lines: /*#__PURE__*/ z.array(
				/*#__PURE__*/ z.object({
					source_id: /*#__PURE__*/ z.string().uuid(),
					source_number: /*#__PURE__*/ z.string(),
					target_id: /*#__PURE__*/ z.string().uuid(),
					target_number: /*#__PURE__*/ z.string(),
					target_due_on: /*#__PURE__*/ z.string(),
					amount_paise: /*#__PURE__*/ z.number().int().gte(1)
				})
			)
		})
	)
});
