import { describe, expect, it } from 'vitest';
import { ApiError, heldNumberOf } from '#lib/api/api-errors.ts';
import { verifyContactSchema, contactDetailSchema } from '#lib/features/operator/supply/schemas.ts';
import { SUPPLY_QUEUE_SORT } from '#lib/features/operator/supply/list-config.ts';
import {
	consentQuestion,
	contactActions,
	contactListParams,
	contactStatusLine,
	verifyDefaults
} from '#lib/features/operator/supply/view-models.ts';
import { ContactDetailDto, TierDto } from '#lib/api/generated/contract/platform.ts';
import { fake } from '../../../../support/fake/vitest.ts';

const tiers = () => [
	fake(TierDto, { code: 'standard', default_sale_limit: 6, base_price_paisa: 15000 }),
	fake(TierDto, { code: 'priority', default_sale_limit: 4, base_price_paisa: 25000 })
];

const detail = (over: Record<string, unknown> = {}) =>
	contactDetailSchema.parse({
		...fake(ContactDetailDto),
		state: 'new',
		do_not_contact: false,
		publishing: false,
		platform_lead_id: null,
		...over
	});

describe('the supply queue', () => {
	it('queue sorts oldest first by default', () => {
		expect(SUPPLY_QUEUE_SORT.options[0]?.value).toBe('created_at:asc');
		expect(contactListParams('queue', {}, '', 'created_at:asc')).toEqual({
			state: ['new', 'in_call', 'busy'],
			sort: 'created_at:asc'
		});
	});

	it('the callback-due filter shows due callbacks', () => {
		expect(contactListParams('queue', { callback_due: 'true' }, '', undefined)).toMatchObject({
			callback_due: true
		});
	});

	it('contacts ask for no state unless one is picked, and a search drops the sort', () => {
		expect(contactListParams('contacts', {}, 'r', 'created_at:asc')).toEqual({
			sort: 'created_at:asc'
		});
		expect(
			contactListParams('contacts', { state: ['rejected'] }, ' Ram ', 'created_at:asc')
		).toEqual({ state: ['rejected'], q: 'Ram' });
	});
});

describe('verify', () => {
	const form = { tier: 'priority', sale_limit: 4, price_override: '', gst_verified: false };

	it('verify needs the consent yes', () => {
		for (const consent_given of [false, undefined]) {
			const res = verifyContactSchema.safeParse({ ...form, consent_given, public_note: '' });
			expect(res.success).toBe(false);
			expect(res.error?.issues[0]?.path).toEqual(['consent_given']);
		}
		expect(
			verifyContactSchema.safeParse({ ...form, consent_given: true, public_note: '' }).success
		).toBe(true);
	});

	it('the consent question is the fixed copy', () => {
		expect(consentQuestion(4)).toBe(
			'May we share your number with up to 4 pharma companies who may call you about supplies?'
		);
	});

	it('verify shows the tier default limit and price', () => {
		expect(verifyDefaults(tiers(), 'priority')).toEqual({
			saleLimit: 4,
			priceHint: 'Leave empty to sell at the tier price, ₹250.'
		});
	});
});

describe('a contact', () => {
	it('a duplicate number on edit names the holder', () => {
		const id = '00000000-0000-4000-8000-000000000001';
		const err = ApiError.fromResponse(
			{ status: 409, headers: new Headers(), url: '/x' },
			{ error: 'contact_duplicate', holder_kind: 'contact', holder_id: id }
		);
		expect(heldNumberOf(err)).toEqual({ kind: 'contact', id });
	});

	it('do not contact disables call and verify', () => {
		expect(contactActions(detail())).toMatchObject({ call: true, verify: true, markDnc: true });
		expect(contactActions(detail({ do_not_contact: true }))).toMatchObject({
			call: false,
			verify: false,
			edit: false,
			markDnc: false,
			liftDnc: true
		});
	});

	it('a verified contact shows Publishing until its lead exists', () => {
		const waiting = detail({ state: 'verified', publishing: true });
		expect(contactStatusLine(waiting)).toBe('Publishing…');
		expect(contactActions(waiting)).toMatchObject({ call: false, verify: false, edit: false });
		expect(contactStatusLine(detail({ state: 'verified' }))).toBeUndefined();
	});
});
