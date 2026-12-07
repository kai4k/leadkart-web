/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RegisterTenantResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RegisterTenantResponse = /*#__PURE__*/ z
	.object({
		tenant_id: z.string().uuid(),
		person_id: z.string().uuid(),
		membership_id: z.string().uuid(),
		person_existed: z.boolean()
	})
	.passthrough();
