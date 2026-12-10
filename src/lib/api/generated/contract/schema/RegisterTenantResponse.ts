/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RegisterTenantResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RegisterTenantResponse = /*#__PURE__*/ z
	.object({
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		person_id: /*#__PURE__*/ z.string().uuid(),
		membership_id: /*#__PURE__*/ z.string().uuid(),
		person_existed: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
