/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ImportLogEntry` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ImportKind } from './ImportKind';
import { ImportStatus } from './ImportStatus';

export const ImportLogEntry = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		kind: ImportKind,
		file_name: z.string().min(1).max(255),
		actor_membership_id: z.string().uuid().optional(),
		by_support: z.boolean(),
		operator_person_id: z.string().uuid().optional(),
		started_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true }),
		created_count: z.number().int().gte(0),
		failed_count: z.number().int().gte(0),
		status: ImportStatus
	})
	.passthrough();
