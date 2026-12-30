import { describe, expect, it, vi } from 'vitest';
import { api } from '#lib/api/bff-client.ts';
import {
	ContactUploadApprovalDto,
	ContactUploadDto,
	ContactUploadStateCountsDto
} from '#lib/api/generated/contract/platform.ts';
import { TEMPLATES } from '#lib/features/imports/index.ts';
import { contactsImportKind } from '#lib/features/operator/supply/import-kind.ts';
import { uploadSchema } from '#lib/features/operator/supply/schemas.ts';
import {
	approveUploadBody,
	uploadApproval,
	uploadStateFacts
} from '#lib/features/operator/supply/view-models.ts';
import { fake } from '../../../../support/fake/vitest.ts';

const match = () => undefined;

/** A file row as the draft holds it: field texts, and the row the kind sends for them. */
function draftRows(...mobiles: string[]) {
	const kind = contactsImportKind();
	return mobiles.map((mobile, index) => {
		const values = { contact_name: `Buyer ${index}`, mobile_e164: mobile };
		return {
			index,
			source: [],
			values,
			row: kind.toRow(values, match),
			verdict: { state: 'unchecked' as const },
			excluded: false
		};
	});
}

describe('the contacts upload', () => {
	it('the row sends mobile_e164', () => {
		const kind = contactsImportKind();
		const at = kind.recognise(TEMPLATES.contacts.headers);
		expect(at?.mobile_e164).toBe(1);

		const example = TEMPLATES.contacts.example[0];
		const values = Object.fromEntries(
			Object.entries(at ?? {}).map(([field, column]) => [field, example[column]])
		);
		expect(kind.toRow(values, match)).toEqual({
			contact_name: 'Ramesh Gupta',
			mobile_e164: '+919876500011',
			email: 'ramesh.gupta@example.com',
			pincode: '302001',
			city: 'Jaipur',
			district: 'Jaipur',
			state: 'Rajasthan',
			street: '12 MI Road',
			has_drug_licence: true,
			has_gst: false,
			has_pan: false,
			business_type: 'PCD',
			medicine_system: 'Allopathic',
			product_ranges: ['Cardiac', 'Diabetic'],
			dosage_forms: ['Tablet', 'Syrup'],
			order_value: 'Upto25000',
			buy_timeline: 'WithinMonth'
		});
	});

	it('a duplicate row is shown before commit', () => {
		const kind = contactsImportKind();
		const found = kind.localChecks(draftRows('98765 00011', '+919876500011', '9876500012'));
		expect([...found]).toEqual([[1, { mobile_e164: ['duplicate_in_import'] }]]);
		expect(kind.errorCopy.contact_duplicate).toBeTruthy();
		expect(kind.errorCopy.do_not_contact).toBeTruthy();
	});

	it('commit lands unverified', async () => {
		const post = vi
			.spyOn(api, 'postJson')
			.mockResolvedValue({ results: [{ index: 0, ok: true, id: 'c1' }] } as never);
		const kind = contactsImportKind();
		const [{ row }] = draftRows('9876500011');
		const body = {
			dry_run: false,
			import_id: '00000000-0000-4000-8000-000000000001',
			file_name: 'buyers.xlsx',
			last_chunk: true,
			rows: [row]
		};
		const answer = await kind.send(body, 'command-1');
		expect(post).toHaveBeenCalledWith(
			'/v1/platform/unverified-contacts/bulk',
			body,
			expect.anything(),
			{ headers: { 'X-Command-Id': 'command-1' }, resendSafe: false }
		);
		// the upload only adds contacts: nothing in a row verifies one, and no import log is Go's to read
		for (const key of ['tier', 'consent_given', 'gst_verified', 'sale_limit'])
			expect(row).not.toHaveProperty(key);
		expect(answer.results[0]?.state).toBe('created');
		expect(kind.logs).toEqual([]);
		post.mockRestore();
	});

	it('approve once, then read-only', () => {
		const upload = (over: Record<string, unknown>) =>
			uploadSchema.parse({ ...fake(ContactUploadDto), approval: null, ...over });
		const counts = fake(ContactUploadStateCountsDto, {
			new: 3,
			in_call: 0,
			busy: 0,
			verified: 2,
			rejected: 0
		});
		expect(uploadApproval(upload({ state: 'open' }))).toEqual({ canApprove: true });

		const approval = fake(ContactUploadApprovalDto, {
			tier: 'priority',
			sale_limit: 4,
			price_override_paisa: null,
			reason: 'Checked at the fair',
			by: '00000000-0000-4000-8000-000000000002',
			at: '2026-12-19T10:00:00Z',
			approved_count: 2
		});
		expect(
			uploadApproval(upload({ state: 'approving', approval, created: 5, state_counts: counts }))
		).toEqual({ canApprove: false, progress: 'Approving… 2 of 5 verified' });
		expect(uploadApproval(upload({ state: 'approved', approval }))).toEqual({
			canApprove: false
		});
		expect(uploadStateFacts(upload({ state_counts: counts })).at(0)).toEqual({
			label: 'New',
			value: '3'
		});
		expect(
			approveUploadBody({
				tier: 'priority',
				sale_limit: 4,
				price_override: '150',
				reason: ' Checked at the fair '
			})
		).toEqual({
			tier: 'priority',
			sale_limit: 4,
			price_override_paisa: 15000,
			reason: 'Checked at the fair'
		});
	});
});
