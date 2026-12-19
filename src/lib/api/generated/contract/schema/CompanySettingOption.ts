/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanySettingOption` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CompanySettingOption = /*#__PURE__*/ z
	.object({
		key: /*#__PURE__*/ z.string(),
		group: /*#__PURE__*/ z.string(),
		kind: /*#__PURE__*/ z.enum(['int', 'bool', 'enum', 'enum_set', 'int_list', 'code', 'date_map']),
		options: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		min: /*#__PURE__*/ z.number().int().optional(),
		max: /*#__PURE__*/ z.number().int().optional(),
		max_items: /*#__PURE__*/ z.number().int().optional(),
		default: /*#__PURE__*/ z.unknown(),
		permission: /*#__PURE__*/ z.enum(['manage', 'tax.manage']),
		in_use: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
