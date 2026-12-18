/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ImportRowKind` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ImportRowKind = /*#__PURE__*/ z.enum([
	'suppliers',
	'products',
	'batches',
	'customers',
	'leads',
	'lead_follow_ups',
	'customer_accounts',
	'opening_receivables',
	'opening_payables'
]);
