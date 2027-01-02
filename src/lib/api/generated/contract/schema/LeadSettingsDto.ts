/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadSettingsDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { CustomFieldDto } from './CustomFieldDto';
import { WebFormSettingsDto } from './WebFormSettingsDto';

export const LeadSettingsDto = /*#__PURE__*/ z
	.object({
		mature_after_days: /*#__PURE__*/ z.number().int(),
		web_form: WebFormSettingsDto,
		custom_fields: /*#__PURE__*/ z.array(CustomFieldDto),
		version: /*#__PURE__*/ z.number().int(),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		updated_by_membership_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
