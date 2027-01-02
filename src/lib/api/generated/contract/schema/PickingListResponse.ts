/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PickingListResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { PickingLineDto } from './PickingLineDto';

export const PickingListResponse = /*#__PURE__*/ z
	.object({ items: /*#__PURE__*/ z.array(PickingLineDto) })
	.passthrough();
