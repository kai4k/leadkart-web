/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PreferencesDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PreferencesRequest } from './PreferencesRequest';

export const PreferencesDto = /*#__PURE__*/ PreferencesRequest.and(
	/*#__PURE__*/ z
		.object({ updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable() })
		.passthrough()
);
