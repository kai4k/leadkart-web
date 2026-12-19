/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BatchRegisterRowDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BatchDto } from './BatchDto';

export const BatchRegisterRowDto = /*#__PURE__*/ BatchDto.and(
	/*#__PURE__*/ z.object({ product_name: /*#__PURE__*/ z.string() }).passthrough()
);
