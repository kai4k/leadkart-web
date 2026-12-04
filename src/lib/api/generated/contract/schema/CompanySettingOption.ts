/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanySettingOption` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CompanySettingOption = /*#__PURE__*/ z
	.object({
		key: z.string(),
		group: z.string(),
		kind: z.enum(['int', 'bool', 'enum', 'enum_set', 'int_list', 'code', 'date_map']),
		options: z.array(z.string()).optional(),
		min: z.number().int().optional(),
		max: z.number().int().optional(),
		max_items: z.number().int().optional(),
		default: z.unknown(),
		permission: z.enum(['manage', 'tax.manage'])
	})
	.passthrough();
