/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetLeadSettingsRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { CustomFieldDto } from './CustomFieldDto';

export const SetLeadSettingsRequest = /*#__PURE__*/ z.object({
	mature_after_days: /*#__PURE__*/ z.number().int().gte(1).lte(3650),
	web_form_enabled: /*#__PURE__*/ z.boolean(),
	web_form_title: /*#__PURE__*/ z.string().max(100),
	custom_fields: /*#__PURE__*/ z.array(CustomFieldDto).max(20)
});
