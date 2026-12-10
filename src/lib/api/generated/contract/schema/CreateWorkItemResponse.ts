/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateWorkItemResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateWorkItemResponse = /*#__PURE__*/ z
	.object({ work_item_id: /*#__PURE__*/ z.string().uuid() })
	.passthrough();
