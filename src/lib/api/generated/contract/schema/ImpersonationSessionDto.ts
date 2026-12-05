/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ImpersonationSessionDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ImpersonationSessionDto = /*#__PURE__*/ z
	.object({
		session_id: z.string().uuid(),
		operator_id: z.string().uuid(),
		target_tenant_id: z.string().uuid(),
		tenant_display_name: z.string(),
		reason: z.string(),
		created_at: z.string().datetime({ offset: true }),
		expires_at: z.string().datetime({ offset: true })
	})
	.passthrough();
