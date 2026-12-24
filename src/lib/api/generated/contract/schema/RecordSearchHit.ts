/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordSearchHit` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RecordSearchHit = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		title: /*#__PURE__*/ z.string(),
		subtitle: /*#__PURE__*/ z.string(),
		parent_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
