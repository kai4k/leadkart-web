/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ProductMovementDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MovementDto } from './MovementDto';

export const ProductMovementDto = /*#__PURE__*/ MovementDto.and(
	/*#__PURE__*/ z.object({ batch_number: /*#__PURE__*/ z.string() }).passthrough()
);
