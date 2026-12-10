/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListPlatformAccessResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PlatformAccessDto } from './PlatformAccessDto';

export const ListPlatformAccessResponse = /*#__PURE__*/ z
	.object({
		entries: /*#__PURE__*/ z.array(PlatformAccessDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
