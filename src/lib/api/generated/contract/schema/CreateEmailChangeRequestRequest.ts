/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateEmailChangeRequestRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateEmailChangeRequestRequest = /*#__PURE__*/ z
	.object({
		new_email: /*#__PURE__*/ z.string().max(254).email(),
		reason: /*#__PURE__*/ z.string().min(1).max(500)
	})
	.passthrough();
