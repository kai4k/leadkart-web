/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListAuditEventsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { AuditEventDto } from './AuditEventDto';

export const ListAuditEventsResponse = /*#__PURE__*/ z
	.object({
		events: z.array(AuditEventDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
