/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ApplyImportCreditsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ApplyImportCreditsResponse = /*#__PURE__*/ z.object({
	applied_parties: /*#__PURE__*/ z.number().int(),
	applications: /*#__PURE__*/ z.number().int(),
	amount_paise: /*#__PURE__*/ z.number().int(),
	remaining_parties: /*#__PURE__*/ z.number().int().gte(1).optional(),
	next_fingerprint: /*#__PURE__*/ z.string().optional(),
	skipped: /*#__PURE__*/ z.array(
		/*#__PURE__*/ z.object({
			party_id: /*#__PURE__*/ z.string().uuid(),
			party_name: /*#__PURE__*/ z.string(),
			reason: /*#__PURE__*/ z.enum(['changed', 'failed'])
		})
	)
});
