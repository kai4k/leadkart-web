/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `InboxChild` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { InboxRowStatus } from './InboxRowStatus';

export const InboxChild = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		kind: /*#__PURE__*/ z.enum([
			'suppliers',
			'products',
			'batches',
			'customer_accounts',
			'opening_bills'
		]),
		source_key: /*#__PURE__*/ z.string(),
		status: InboxRowStatus
	})
	.passthrough();
