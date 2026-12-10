/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HomeSubject` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HomeSubject = /*#__PURE__*/ z
	.object({
		name: /*#__PURE__*/ z.string(),
		ref: /*#__PURE__*/ z.string(),
		place: /*#__PURE__*/ z.string(),
		at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		minutes: /*#__PURE__*/ z.number().int(),
		days: /*#__PURE__*/ z.number().int(),
		product: /*#__PURE__*/ z.string(),
		batch: /*#__PURE__*/ z.string(),
		boxes: /*#__PURE__*/ z.number().int(),
		carrier: /*#__PURE__*/ z.string(),
		items: /*#__PURE__*/ z.number().int(),
		stage: /*#__PURE__*/ z.string()
	})
	.partial()
	.passthrough();
