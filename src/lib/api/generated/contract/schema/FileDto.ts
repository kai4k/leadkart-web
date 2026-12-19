/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `FileDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const FileDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		purpose: /*#__PURE__*/ z.enum(['letterhead_logo', 'signature']),
		content_type: /*#__PURE__*/ z.literal('image/png'),
		size_bytes: /*#__PURE__*/ z.number().int(),
		width: /*#__PURE__*/ z.number().int(),
		height: /*#__PURE__*/ z.number().int(),
		sha256: /*#__PURE__*/ z.string(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
