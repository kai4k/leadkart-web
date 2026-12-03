/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `preferences` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const PreferencesRequest = /*#__PURE__*/ z
	.object({
		palette: z.enum(['iris', 'ocean', 'coral', 'emerald']),
		mode: z.enum(['light', 'dark', 'auto']),
		dock: z.enum(['bottom', 'side']),
		auto_hide_dock: z.boolean(),
		density: z.enum(['comfortable', 'compact']),
		transparency: z.enum(['glass', 'reduced', 'off'])
	})
	.passthrough();
export const PreferencesDto = /*#__PURE__*/ PreferencesRequest.and(
	z.object({ updated_at: z.string().datetime({ offset: true }).nullable() }).passthrough()
);

export { ErrorResponse };
