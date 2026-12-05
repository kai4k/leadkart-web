/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RegisterTenantRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RegisterTenantRequest = /*#__PURE__*/ z
	.object({
		slug: z
			.string()
			.min(3)
			.max(63)
			.regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/),
		legal_name: z.string().max(200),
		display_name: z.string().max(200),
		admin_email: z.string().email(),
		admin_password: z.string().min(8),
		admin_first_name: z.string(),
		admin_last_name: z.string()
	})
	.passthrough();
