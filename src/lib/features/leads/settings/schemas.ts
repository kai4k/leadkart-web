/** The company's lead settings (`/v1/crm/lead-settings`): the wire shape and the form over it. */
import { z } from 'zod';
import { LeadSettingsDto } from '#lib/api/generated/contract/crm.ts';

export const MAX_CUSTOM_FIELDS = 20;

export const leadSettingsSchema = LeadSettingsDto;
export type LeadSettings = z.output<typeof leadSettingsSchema>;

export const settingsFormSchema = z
	.object({
		mature_after_days: z
			.number('form.required')
			.int('form.invalid')
			.min(1, 'form.invalid')
			.max(3650, 'form.invalid'),
		web_form_enabled: z.boolean(),
		web_form_title: z.string().trim().max(100, 'form.tooLong'),
		custom_fields: z
			.array(
				z.object({
					id: z.string().optional(),
					label: z.string().trim().min(1, 'form.required').max(40, 'form.tooLong'),
					active: z.boolean()
				})
			)
			.max(MAX_CUSTOM_FIELDS, 'form.errors.tooMany')
	})
	.refine((v) => !v.web_form_enabled || v.web_form_title.length > 0, {
		path: ['web_form_title'],
		message: 'form.required'
	});
export type SettingsBody = z.output<typeof settingsFormSchema>;

/** The form as it starts: every existing field goes back with its id (a field is switched off, never removed). */
export const settingsValues = (held: LeadSettings): SettingsBody => ({
	mature_after_days: held.mature_after_days,
	web_form_enabled: held.web_form.enabled,
	web_form_title: held.web_form.title ?? '',
	custom_fields: held.custom_fields.map((f) => ({ ...f }))
});
