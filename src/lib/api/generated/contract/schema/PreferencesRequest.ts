/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PreferencesRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PreferencesRequest = /*#__PURE__*/ z
	.object({
		palette: /*#__PURE__*/ z.enum(['iris', 'ocean', 'coral', 'emerald']),
		mode: /*#__PURE__*/ z.enum(['light', 'dark', 'auto']),
		dock: /*#__PURE__*/ z.enum(['bottom', 'side']),
		auto_hide_dock: /*#__PURE__*/ z.boolean(),
		density: /*#__PURE__*/ z.enum(['comfortable', 'compact']),
		transparency: /*#__PURE__*/ z.enum(['glass', 'reduced', 'off']),
		shortcuts: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
