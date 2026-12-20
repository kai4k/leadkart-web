/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ShareLinkDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ShareLinkDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		variant: /*#__PURE__*/ z.enum(['print', 'share']),
		expires_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		created_by_name: /*#__PURE__*/ z.string(),
		revoked_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullish(),
		revoke_reason: /*#__PURE__*/ z.string().optional(),
		revoked_by_name: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
