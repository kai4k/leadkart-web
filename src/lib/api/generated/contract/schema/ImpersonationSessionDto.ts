/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ImpersonationSessionDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ImpersonationSessionDto = /*#__PURE__*/ z
	.object({
		session_id: /*#__PURE__*/ z.string().uuid(),
		operator_id: /*#__PURE__*/ z.string().uuid(),
		target_tenant_id: /*#__PURE__*/ z.string().uuid(),
		tenant_display_name: /*#__PURE__*/ z.string(),
		reason: /*#__PURE__*/ z.string(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		expires_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
