/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `putApiv1homelayouts_Body` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const putApiv1homelayouts_Body = /*#__PURE__*/ z
	.object({
		lanes: /*#__PURE__*/ z.array(/*#__PURE__*/ z.array(/*#__PURE__*/ z.string())),
		hidden: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		version: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
