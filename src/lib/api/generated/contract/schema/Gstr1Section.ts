/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `Gstr1Section` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const Gstr1Section = /*#__PURE__*/ z.enum([
	'summary',
	'b2b',
	'b2cl',
	'b2cs',
	'cdnr',
	'cdnur',
	'nil',
	'hsn-b2b',
	'hsn-b2c',
	'docs'
]);
