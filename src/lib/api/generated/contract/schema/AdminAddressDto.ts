/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AdminAddressDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const AdminAddressDto = /*#__PURE__*/ z
	.object({
		street: /*#__PURE__*/ z.string(),
		city: /*#__PURE__*/ z.string(),
		district: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.string(),
		state_code: /*#__PURE__*/ z.string(),
		pincode: /*#__PURE__*/ z.string()
	})
	.partial()
	.passthrough();
