/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseOrderEditRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { PurchaseOrderRequest } from './PurchaseOrderRequest';

export const PurchaseOrderEditRequest = /*#__PURE__*/ PurchaseOrderRequest.and(
	/*#__PURE__*/ z.object({ expected_version: /*#__PURE__*/ z.number().int() }).passthrough()
);
