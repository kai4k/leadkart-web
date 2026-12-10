/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HomePeekRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HomePeekRow = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string(),
		document_kind: /*#__PURE__*/ z.literal('opening').optional(),
		name: /*#__PURE__*/ z.string(),
		ref: /*#__PURE__*/ z.string().optional(),
		place: /*#__PURE__*/ z.string().optional(),
		days: /*#__PURE__*/ z.number().int().optional(),
		items: /*#__PURE__*/ z.number().int().optional(),
		amount_paise: /*#__PURE__*/ z.number().int().optional()
	})
	.passthrough();
