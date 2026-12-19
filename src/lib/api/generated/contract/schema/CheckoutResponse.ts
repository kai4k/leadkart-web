/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CheckoutResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CheckoutLineDto } from './CheckoutLineDto';

export const CheckoutResponse = /*#__PURE__*/ z
	.object({ lines: /*#__PURE__*/ z.array(CheckoutLineDto) })
	.passthrough();
