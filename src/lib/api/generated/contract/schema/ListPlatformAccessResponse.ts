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
		entries: z.array(PlatformAccessDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
