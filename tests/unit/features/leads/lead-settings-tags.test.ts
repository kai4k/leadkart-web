/** PBI-74: lead settings, custom fields, tags and the tag filter. */
import { describe, expect, it } from 'vitest';
import { fake, fakeLead } from '../../../support/fake/vitest.ts';
import { CustomFieldDto, LeadSettingsDto } from '#lib/api/generated/contract/crm.ts';
import { createLeadSchema, type CrmLeadDto } from '#lib/features/leads/schemas.ts';
import { settingsFormSchema, settingsValues } from '#lib/features/leads/settings/schemas.ts';
import { customFieldFacts, leadListParams, leadPatch } from '#lib/features/leads/view-models.ts';

const BEDS = '6f1c2b34-5a6d-4e7f-8a90-1b2c3d4e5f60';
const beds = fake(CustomFieldDto, { id: BEDS, label: 'Beds', active: true });
const held = () =>
	fake(LeadSettingsDto, {
		mature_after_days: 30,
		web_form: { enabled: false, key: undefined, title: undefined },
		custom_fields: [beds],
		version: 2
	});

const form = createLeadSchema.parse({
	contact_name: 'Asha',
	phone_e164: '+919876543210',
	city: '',
	district: '',
	state_code: '',
	pincode: '452001',
	business_type: '',
	medicine_system: '',
	tags: ['vip'],
	custom_fields: { [BEDS]: '' }
});

describe('lead settings', () => {
	it('starts the form from what is held and sends every existing field back with its id', () => {
		const values = settingsValues(held());
		expect(values).toMatchObject({ web_form_enabled: false, web_form_title: '' });
		expect(settingsFormSchema.parse(values)).toEqual({
			mature_after_days: 30,
			web_form_enabled: false,
			web_form_title: '',
			custom_fields: [beds]
		});
	});
});

describe('tags and custom fields on a lead', () => {
	const lead = (over: Partial<CrmLeadDto>) => fakeLead(over) as CrmLeadDto;

	it('sends them on edit only when changed; a cleared one is sent', () => {
		const same = leadPatch(form, lead({ tags: ['vip'], custom_fields: {} }));
		expect(same).not.toHaveProperty('tags');
		expect(same).not.toHaveProperty('custom_fields');
		const cleared = leadPatch(
			{ ...form, tags: [] },
			lead({ tags: ['vip'], custom_fields: { [BEDS]: '20' } })
		);
		expect(cleared).toMatchObject({ tags: [], custom_fields: { [BEDS]: '' } });
	});

	it('shows the values of the fields that still have one', () => {
		expect(customFieldFacts(lead({ custom_fields: { [BEDS]: '20' } }), [beds])).toEqual([
			{ label: 'Beds', value: '20' }
		]);
	});

	it('filters the list by tag', () => {
		expect(leadListParams('all', { tag: ['vip'] }, 'm-1').tag).toEqual(['vip']);
	});
});
