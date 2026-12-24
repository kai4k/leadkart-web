/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordSearchResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { RecordSearchGroup } from './RecordSearchGroup';

export const RecordSearchResponse = /*#__PURE__*/ z
	.object({
		groups: /*#__PURE__*/ z.array(RecordSearchGroup),
		has_partial: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
