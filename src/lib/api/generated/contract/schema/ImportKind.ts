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
	'customers',
	'leads',
	'lead_follow_ups',
	'customer_accounts',
	'opening_receivables',
	'opening_payables',
	'platform_contacts'
]);
