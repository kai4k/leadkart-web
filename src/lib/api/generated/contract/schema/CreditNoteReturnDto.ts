/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreditNoteReturnDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreditNoteReturnDto = /*#__PURE__*/ z
	.object({
		batch_id: /*#__PURE__*/ z.string().uuid(),
		qty: /*#__PURE__*/ z.number().int().gte(1),
		condition: /*#__PURE__*/ z.enum(['saleable', 'expired', 'damaged'])
	})
	.passthrough();
