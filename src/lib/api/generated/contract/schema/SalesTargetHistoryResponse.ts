/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SalesTargetHistoryResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { SalesTargetVersion } from './SalesTargetVersion';

export const SalesTargetHistoryResponse = /*#__PURE__*/ z
	.object({
		membership_id: /*#__PURE__*/ z.string().uuid(),
		period: /*#__PURE__*/ z.string(),
		versions: /*#__PURE__*/ z.array(SalesTargetVersion)
	})
	.passthrough();
