/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `postApiv1usersUserIddocuments_Body` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const postApiv1usersUserIddocuments_Body = /*#__PURE__*/ z
	.object({
		file_id: /*#__PURE__*/ z.string().uuid(),
		kind: /*#__PURE__*/ z.enum(['id_proof', 'address_proof', 'pan', 'offer_letter', 'other']),
		title: /*#__PURE__*/ z.string().max(120)
	})
	.passthrough();
