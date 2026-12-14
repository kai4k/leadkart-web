/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkLandedRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BulkLandingReason } from './BulkLandingReason';
import { ImportNote } from './ImportNote';
import { MissingFieldGap } from './MissingFieldGap';

export const BulkLandedRow = /*#__PURE__*/ z
	.object({
		index: /*#__PURE__*/ z.number().int().gte(0),
		source_key: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.enum(['created', 'incomplete', 'already_there', 'to_fix']),
		id: /*#__PURE__*/ z.string().uuid().optional(),
		assignee_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		missing_fields: /*#__PURE__*/ z.array(MissingFieldGap).optional(),
		reasons: /*#__PURE__*/ z.array(BulkLandingReason).optional(),
		notes: /*#__PURE__*/ z.array(ImportNote).optional(),
		takes: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional()
	})
	.passthrough();
