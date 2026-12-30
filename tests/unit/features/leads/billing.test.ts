import { describe, expect, it } from 'vitest';
import { onField } from '#lib/api/on-field.ts';
import { ValidationError } from '#lib/api/api-errors.ts';
import { createLeadSchema } from '#lib/features/leads/schemas.ts';
import { billingFacts, leadPatch } from '#lib/features/leads/view-models.ts';
import { fieldMessageText } from '#lib/utils/field-error-copy.ts';
import { gstinPan, gstinStateCode } from '#lib/utils/indian-formats.ts';
import { fakeLead } from '../../../support/fake/vitest.ts';

const form = {
	contact_name: 'Kavita',
	phone_e164: '+919876543299',
	city: '',
	district: '',
	state_code: '' as const,
	pincode: '452001',
	business_type: '' as const,
	medicine_system: '' as const,
	gstin: '',
	pan_number: '',
	address_line1: '',
	address_line2: '',
	contact_person: '',
	email: '',
	drug_licence_numbers: ''
};
const lead = (over: Record<string, string> = {}) =>
	fakeLead({
		id: '00000000-0000-4000-8000-000000000501',
		gstin: undefined,
		pan_number: undefined,
		address_line1: undefined,
		address_line2: undefined,
		contact_person: undefined,
		email: undefined,
		drug_licence_numbers: undefined,
		...over
	});

describe('billing fields on a lead', () => {
	it('tidies GSTIN and PAN and checks their format only', () => {
		const out = createLeadSchema.parse({
			...form,
			gstin: ' 27abcpe1234f1z5 ',
			pan_number: 'abcpe1234f'
		});
		expect(out.gstin).toBe('27ABCPE1234F1Z5');
		expect(out.pan_number).toBe('ABCPE1234F');
		const bad = createLeadSchema.safeParse({ ...form, gstin: '27AB', pan_number: 'X', email: 'a' });
		expect(bad.error?.issues.map((i) => i.path[0]).sort()).toEqual([
			'email',
			'gstin',
			'pan_number'
		]);
	});

	it('reads the state and PAN inside a GSTIN', () => {
		expect(gstinStateCode('27')).toBe('27');
		expect(gstinStateCode('AB')).toBeUndefined();
		expect(gstinPan('27ABCPE1234F1Z5')).toBe('ABCPE1234F');
		expect(gstinPan('27ABCDE12')).toBeUndefined();
	});

	it('sends a billing field on edit only when it changed, a cleared one as ""', () => {
		const held = lead({ email: 'a@b.in', contact_person: 'Ravi' });
		const sent = leadPatch(
			{ ...form, email: '', contact_person: 'Ravi', address_line1: '12 MG Road' },
			held
		);
		expect(sent).toMatchObject({ email: '', address_line1: '12 MG Road', pincode: '452001' });
		for (const key of ['contact_person', 'gstin', 'pan_number', 'address_line2'])
			expect(sent).not.toHaveProperty(key);
	});

	it('lists the billing facts, none for a lead with nothing to bill to', () => {
		expect(billingFacts(lead())).toEqual([]);
		const facts = billingFacts(lead({ gstin: '27ABCPE1234F1Z5', address_line1: '12 MG Road' }));
		expect(facts.find((f) => f.label === 'GSTIN')?.value).toBe('27ABCPE1234F1Z5');
		expect(facts.find((f) => f.label === 'Address')?.value).toBe('12 MG Road');
	});

	it("says Go's mismatch codes and a field-less gstin_invalid on their fields", () => {
		const say = (code: string) => fieldMessageText(code, (key) => `copy of ${key}`);
		expect(say('gstin_state_mismatch')).toBe('copy of form.errors.gstinStateMismatch');
		expect(say('gstin_pan_mismatch')).toBe('copy of form.errors.gstinPanMismatch');
		const refused = Object.assign(new ValidationError({}, 422), { code: 'gstin_invalid' });
		const out = onField(refused, {
			gstin_invalid: 'gstin'
		});
		expect((out as ValidationError).fields).toEqual({ gstin: 'form.errors.gstinInvalid' });
	});
});
