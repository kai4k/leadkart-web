/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `InboxRowSummary` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BulkLandingReason } from './BulkLandingReason';
import { ImportRowKind } from './ImportRowKind';
import { InboxRowStatus } from './InboxRowStatus';

export const InboxRowSummary = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		import_id: /*#__PURE__*/ z.string().uuid(),
		kind: ImportRowKind,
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
		edited_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		edited_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		edited_by_support: /*#__PURE__*/ z.boolean(),
		edited_by_operator_person_id: /*#__PURE__*/ z.string().uuid().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		version: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
