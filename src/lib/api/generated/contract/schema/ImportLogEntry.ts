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
		id: /*#__PURE__*/ z.string().uuid(),
		kind: ImportKind,
		file_name: /*#__PURE__*/ z.string().min(1).max(255),
		actor_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		by_support: /*#__PURE__*/ z.boolean(),
		operator_person_id: /*#__PURE__*/ z.string().uuid().optional(),
		started_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		created_count: /*#__PURE__*/ z.number().int().gte(0),
		failed_count: /*#__PURE__*/ z.number().int().gte(0),
		status: ImportStatus
	})
	.passthrough();
