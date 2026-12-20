/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetDefaultSavedViewRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SetDefaultSavedViewRequest = /*#__PURE__*/ z
	.object({
		list_key: /*#__PURE__*/ z.string(),
		view_id: /*#__PURE__*/ z.string().uuid().nullable()
	})
	.passthrough();
