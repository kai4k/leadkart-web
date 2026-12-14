/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateImpersonationSessionResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateImpersonationSessionResponse = /*#__PURE__*/ z
	.object({
		session_id: /*#__PURE__*/ z.string().uuid(),
		tenant_display_name: /*#__PURE__*/ z.string(),
		expires_at_utc: /*#__PURE__*/ z.string().datetime({ offset: true }),
		access_token: /*#__PURE__*/ z.string(),
		access_token_expires_at_utc: /*#__PURE__*/ z.string().datetime({ offset: true }),
		token_type: /*#__PURE__*/ z.literal('Bearer')
	})
	.passthrough();
