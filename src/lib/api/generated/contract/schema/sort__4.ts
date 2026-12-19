/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `sort__4` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ListSort } from './ListSort';

export const sort__4 = /*#__PURE__*/ ListSort.and(/*#__PURE__*/ z.unknown())
	.optional()
	.default('last_verified_at:desc');
