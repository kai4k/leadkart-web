/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DrugLicenceListResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { DrugLicenceDto } from './DrugLicenceDto';

export const DrugLicenceListResponse = /*#__PURE__*/ z
	.object({ items: /*#__PURE__*/ z.array(DrugLicenceDto), has_more: /*#__PURE__*/ z.boolean() })
	.passthrough();
