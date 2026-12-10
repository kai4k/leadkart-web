/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `InboxRowSummary` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BulkLandingReason } from './BulkLandingReason';
import { InboxRowStatus } from './InboxRowStatus';

export const InboxRowSummary = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		import_id: /*#__PURE__*/ z.string().uuid(),
		kind: /*#__PURE__*/ z.enum([
			'suppliers',
			'products',
			'batches',
			'customer_accounts',
			'opening_bills'
		]),
		source_key: /*#__PURE__*/ z.string(),
		status: InboxRowStatus,
		payload: /*#__PURE__*/ z.object({}).partial().passthrough(),
		reasons: /*#__PURE__*/ z.array(BulkLandingReason),
		waiting_for: /*#__PURE__*/ z
			.object({ kind: /*#__PURE__*/ z.string(), source_key: /*#__PURE__*/ z.string() })
			.passthrough()
			.optional(),
		record_id: /*#__PURE__*/ z.string().uuid().optional(),
		resolved_state: /*#__PURE__*/ z.enum(['created', 'incomplete', 'already_there']).optional(),
		dismiss_reason: /*#__PURE__*/ z.string().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		version: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
