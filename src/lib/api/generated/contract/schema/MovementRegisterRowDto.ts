/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MovementRegisterRowDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ProductMovementDto } from './ProductMovementDto';

export const MovementRegisterRowDto = /*#__PURE__*/ ProductMovementDto.and(
	/*#__PURE__*/ z.object({ product_name: /*#__PURE__*/ z.string() }).passthrough()
);
