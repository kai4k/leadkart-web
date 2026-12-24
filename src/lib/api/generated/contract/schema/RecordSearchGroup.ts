/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordSearchGroup` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { RecordSearchHit } from './RecordSearchHit';

export const RecordSearchGroup = /*#__PURE__*/ z
	.object({ kind: /*#__PURE__*/ z.string(), hits: /*#__PURE__*/ z.array(RecordSearchHit) })
	.passthrough();
