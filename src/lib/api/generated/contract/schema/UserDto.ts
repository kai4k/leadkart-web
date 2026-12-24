/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UserDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { UserHandoverDto } from './UserHandoverDto';
import { UserPermissionOverridesDto } from './UserPermissionOverridesDto';

export const UserDto = /*#__PURE__*/ z
	.object({
		membership_id: /*#__PURE__*/ z.string().uuid(),
		person_id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		email: /*#__PURE__*/ z.string(),
		first_name: /*#__PURE__*/ z.string(),
		last_name: /*#__PURE__*/ z.string(),
		status: /*#__PURE__*/ z.enum(['active', 'inactive', 'left']),
		designation: /*#__PURE__*/ z.string().optional(),
		department: /*#__PURE__*/ z.string().optional(),
		status_message: /*#__PURE__*/ z.string().optional(),
		joined_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		joined_on: /*#__PURE__*/ z.string().optional(),
		employment_type: /*#__PURE__*/ z
			.enum(['full_time', 'part_time', 'contract', 'intern'])
			.optional(),
		left_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		reports_to: /*#__PURE__*/ z.string().uuid().optional(),
		role_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()),
		mobile: /*#__PURE__*/ z
			.string()
			.regex(/^\+91[6-9][0-9]{9}$/)
			.optional(),
		tenant_display_name: /*#__PURE__*/ z.string().optional(),
		tenant_slug: /*#__PURE__*/ z.string().optional(),
		permission_overrides: /*#__PURE__*/ UserPermissionOverridesDto.optional(),
		overrides_version: /*#__PURE__*/ z.string().optional(),
		handover: /*#__PURE__*/ UserHandoverDto.optional()
	})
	.passthrough();
