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
		index: z.number().int().gte(0),
		source_key: z.string(),
		state: z.enum(['created', 'incomplete', 'already_there', 'to_fix']),
		id: z.string().uuid().optional(),
		missing_fields: z.array(MissingFieldGap).optional(),
		reasons: z.array(BulkLandingReason).optional(),
		notes: z.array(ImportNote).optional()
	})
	.passthrough();
