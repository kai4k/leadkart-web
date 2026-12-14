/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PostWriteOffRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PostWriteOffRequest = /*#__PURE__*/ z
	.object({
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		reason: /*#__PURE__*/ z.string().min(10).max(1000)
	})
	.passthrough();
