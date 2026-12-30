/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintSheet` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintLetterhead } from './PrintLetterhead';
import { PrintMeta } from './PrintMeta';
import { PrintPayment } from './PrintPayment';

export const PrintSheet = /*#__PURE__*/ z
	.object({
		layout_version: /*#__PURE__*/ z.number().int(),
		meta: PrintMeta,
		letterhead: PrintLetterhead,
		payment: /*#__PURE__*/ PrintPayment.optional(),
		amount_in_words: /*#__PURE__*/ z.string().optional(),
		cancelled: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
