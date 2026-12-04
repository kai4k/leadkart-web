/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PreferencesRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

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
