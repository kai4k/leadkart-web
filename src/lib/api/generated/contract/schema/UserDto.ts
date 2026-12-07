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
		membership_id: z.string().uuid(),
		person_id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		email: z.string(),
		first_name: z.string(),
		last_name: z.string(),
		status: z.enum(['active', 'inactive', 'left']),
		designation: z.string().optional(),
		department: z.string().optional(),
		status_message: z.string().optional(),
		joined_at: z.string().datetime({ offset: true }).optional(),
		left_at: z.string().datetime({ offset: true }).optional(),
		reports_to: z.string().uuid().optional(),
		role_ids: z.array(z.string().uuid()),
		tenant_display_name: z.string().optional(),
		tenant_slug: z.string().optional(),
		permission_overrides: UserPermissionOverridesDto.optional(),
		overrides_version: z.string().optional(),
		handover: UserHandoverDto.optional()
	})
	.passthrough();
