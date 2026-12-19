/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `sort__5` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ListSort } from './ListSort';

export const sort__5 = /*#__PURE__*/ ListSort.and(/*#__PURE__*/ z.unknown())
	.optional()
	.default('purchased_at:desc');
