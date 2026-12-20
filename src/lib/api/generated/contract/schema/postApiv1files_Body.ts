/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `postApiv1files_Body` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const postApiv1files_Body = /*#__PURE__*/ z
	.object({
		purpose: /*#__PURE__*/ z.enum(['letterhead_logo', 'signature']),
		file: /*#__PURE__*/ z.instanceof(File)
	})
	.passthrough();
