/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateImpersonationSessionRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateImpersonationSessionRequest = /*#__PURE__*/ z
	.object({
		target_tenant_id: /*#__PURE__*/ z.string().uuid(),
		reason: /*#__PURE__*/ z.string().min(10),
		duration_minutes: /*#__PURE__*/ z.number().int().gte(1).lte(240).optional().default(30)
	})
	.passthrough();
