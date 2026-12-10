/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkLandingAnswer` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BulkLandedRow } from './BulkLandedRow';

export const BulkLandingAnswer = /*#__PURE__*/ z
	.object({
		import_id: /*#__PURE__*/ z.string().uuid(),
		results: /*#__PURE__*/ z.array(BulkLandedRow)
	})
	.passthrough();
