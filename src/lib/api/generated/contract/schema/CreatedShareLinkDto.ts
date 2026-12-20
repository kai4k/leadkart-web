/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreatedShareLinkDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreatedShareLinkDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		token: /*#__PURE__*/ z.string(),
		path: /*#__PURE__*/ z.string(),
		expires_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
