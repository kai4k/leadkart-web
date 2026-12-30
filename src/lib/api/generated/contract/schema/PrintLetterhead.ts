/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintLetterhead` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintImage } from './PrintImage';
import { PrintLicence } from './PrintLicence';

export const PrintLetterhead = /*#__PURE__*/ z
	.object({
		legal_name: /*#__PURE__*/ z.string(),
		display_name: /*#__PURE__*/ z.string(),
		address_lines: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		state_code: /*#__PURE__*/ z.string(),
		state_name: /*#__PURE__*/ z.string(),
		gstin: /*#__PURE__*/ z.string(),
		pan: /*#__PURE__*/ z.string(),
		phone: /*#__PURE__*/ z.string(),
		email: /*#__PURE__*/ z.string(),
		website: /*#__PURE__*/ z.string(),
		licences: /*#__PURE__*/ z.array(PrintLicence).optional(),
		logo: /*#__PURE__*/ PrintImage.optional(),
		signature: /*#__PURE__*/ PrintImage.optional(),
		signatory_name: /*#__PURE__*/ z.string(),
		signatory_title: /*#__PURE__*/ z.string()
	})
	.passthrough();
