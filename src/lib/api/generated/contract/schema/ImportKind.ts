/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ImportKind` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ImportKind = /*#__PURE__*/ z.enum([
	'suppliers',
	'products',
	'batches',
	'users',
	'leads',
	'customer_accounts',
	'opening_bills'
]);
