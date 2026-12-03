/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `sessions` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const SessionDto = /*#__PURE__*/ z
	.object({
		family_id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		device_label: z.string(),
		created_at: z.string().datetime({ offset: true }),
		last_used_at: z.string().datetime({ offset: true }),
		is_current: z.boolean()
	})
	.passthrough();
export const ListSessionsResponse = /*#__PURE__*/ z
	.object({ sessions: z.array(SessionDto) })
	.passthrough();
export const RevokeAllSessionsRequest = /*#__PURE__*/ z
	.object({ except_current: z.boolean(), reason: z.string() })
	.partial()
	.passthrough();
export const RevokeAllSessionsResponse = /*#__PURE__*/ z
	.object({ revoked_count: z.number().int() })
	.passthrough();

export { ErrorResponse };
