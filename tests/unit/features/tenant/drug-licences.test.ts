import { describe, expect, it } from 'vitest';
import { ConflictError, ValidationError } from '#lib/api/api-errors.ts';
import { companyHref } from '#lib/components/feedback/missing-field-links.ts';
import { drugLicenceFormSchema, type DrugLicence } from '#lib/features/tenant/schemas.ts';
import {
	drugLicenceBody,
	drugLicenceRows
} from '#lib/features/tenant/view-models-drug-licences.ts';
import { drugLicenceRefusal } from '#lib/features/tenant/drug-licence-refusal.ts';
import { fakeDrugLicence } from '../../../support/fake/vitest.ts';

const licence = (over: Partial<DrugLicence> = {}): DrugLicence =>
	fakeDrugLicence(
		{
			forms: ['20B', '21B'],
			number: 'MH-MZ1-123456',
			issuing_state_code: '27',
			valid_from: '2026-04-01',
			active: true,
			status: 'active',
			version: 1,
			...over
		},
		{ include: [] }
	);

describe('drug licence rows', () => {
	it('words the forms, validity and state of each licence', () => {
		const [row] = drugLicenceRows([licence()]);
		expect(row.forms).toBe('20B, 21B');
		expect(row.validity).toBe('From 1 Apr 2026 · No end');
		expect(row.status).toEqual({ label: 'Active', variant: 'success' });
	});

	it('lists the soonest to end first and open-ended ones last', () => {
		const rows = drugLicenceRows([
			licence({ number: 'open' }),
			licence({ number: 'late', valid_to: '2030-01-01', status: 'inactive', active: false }),
			licence({ number: 'soon', valid_to: '2026-05-01', status: 'expired' })
		]);
		expect(rows.map((r) => r.number)).toEqual(['soon', 'late', 'open']);
		expect(rows[0].status.label).toBe('Expired');
		expect(rows[1].status.label).toBe('Inactive');
		expect(rows[0].validity).toBe('1 Apr 2026 to 1 May 2026');
	});
});

describe('drug licence form', () => {
	const values = {
		forms: ['20B'],
		number: ' mh-mz1-123456 ',
		issuing_state_code: '27',
		valid_from: '2026-04-01',
		valid_to: ''
	};

	it('tidies the number and leaves an empty end date out', () => {
		const parsed = drugLicenceFormSchema.parse(values);
		expect(drugLicenceBody(parsed)).toEqual({
			forms: ['20B'],
			number: 'MH-MZ1-123456',
			issuing_state_code: '27',
			valid_from: '2026-04-01'
		});
	});

	it('refuses no forms and an end before the start', () => {
		const bad = drugLicenceFormSchema.safeParse({ ...values, forms: [], valid_to: '2026-03-01' });
		expect(bad.success).toBe(false);
		expect(bad.error?.issues.map((i) => i.path[0])).toEqual(
			expect.arrayContaining(['forms', 'valid_to'])
		);
	});

	it('puts a duplicate number on the number field, and leaves a version conflict for the banner', () => {
		const duplicate = new ConflictError(undefined, undefined, undefined);
		duplicate.code = 'drug_licence_duplicate';
		const said = drugLicenceRefusal(duplicate);
		expect(said).toBeInstanceOf(ValidationError);
		expect((said as ValidationError).fields).toEqual({
			number: 'form.errors.drugLicenceDuplicate'
		});
		const stale = new ConflictError(undefined, undefined, undefined);
		stale.code = 'drug_licence_version_conflict';
		expect(drugLicenceRefusal(stale)).toBe(stale);
	});
});

describe('the missing drug licence', () => {
	it('links to Drug licences', () => {
		expect(companyHref('drug_licence')).toBe('/(app)/settings/tenant/licences');
	});
});
