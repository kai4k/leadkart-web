/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintParty` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintParty = /*#__PURE__*/ z
	.object({
		title: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string(),
		contact_person: /*#__PURE__*/ z.string(),
		address_lines: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		state_code: /*#__PURE__*/ z.string(),
		state_name: /*#__PURE__*/ z.string(),
		gstin: /*#__PURE__*/ z.string(),
		pan: /*#__PURE__*/ z.string(),
		drug_licences: /*#__PURE__*/ z.string(),
		phone: /*#__PURE__*/ z.string(),
		email: /*#__PURE__*/ z.string()
	})
	.passthrough();
