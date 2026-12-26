/** CRM depth (PBI-26): licence expiry, the undo window, the channel on create and edit, and the gateway. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	createLead,
	mergeLead,
	replaceLeadLicences,
	updateLeadContact
} from '#lib/features/leads/api.ts';
import { leadContactSchema, leadLicenceSchema } from '#lib/features/leads/schemas.ts';
import {
	canUndoConversion,
	leadPatch,
	licenceSet,
	licenceState
} from '#lib/features/leads/view-models.ts';
import { fakeLead } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function stub(body: unknown, status = 200) {
	const fetchMock = vi.fn().mockResolvedValue(
		new Response(body === null ? null : JSON.stringify(body), {
			status,
			headers: { 'content-type': 'application/json' }
		})
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const call = (m: ReturnType<typeof vi.fn>) => {
	const [url, init] = m.mock.calls[0] as [string, RequestInit];
	return {
		path: new URL(url, 'http://x').pathname,
		method: init.method,
		body: init.body ? JSON.parse(String(init.body)) : undefined
	};
};

describe('licenceState', () => {
	const today = '2026-03-01';
	it('reads an expiry as Go judges it: soon is 30 days', () => {
		expect(licenceState(undefined, today).label).toBe('Expiry not known');
		expect(licenceState('2026-02-28', today).label).toBe('Expired');
		expect(licenceState('2026-03-01', today).label).toBe('Expires in 0 days');
		expect(licenceState('2026-03-02', today).label).toBe('Expires in 1 day');
		expect(licenceState('2026-03-31', today).label).toBe('Expires in 30 days');
		expect(licenceState('2026-04-01', today).label).toBe('Valid');
	});
});

describe('licenceSet', () => {
	const a = { number: 'A/1', forms: ['20B' as const], valid_to: '2027-01-01', active: true };
	const b = { number: 'B/2', forms: ['21B' as const], active: true };
	it('keeps the others, swaps the replaced one and never sends a number twice', () => {
		const next = { number: 'C/3', forms: ['20B' as const], valid_from: '', valid_to: '' };
		expect(licenceSet([a, b], a, next).map((l) => l.number)).toEqual(['B/2', 'C/3']);
		expect(licenceSet([a, b], null, next)).toHaveLength(3);
		expect(licenceSet([a], null, { ...next, number: 'A/1' })).toEqual([
			{ number: 'A/1', forms: ['20B'], valid_from: undefined, valid_to: undefined, active: true }
		]);
	});
});

describe('canUndoConversion', () => {
	const won = () => fakeLead({ stage: 'converted', converted_at: '2026-03-01T10:00:00+05:30' });
	it('is open for 7 company days and closed after', () => {
		expect(canUndoConversion(won(), new Date('2026-03-08T23:00:00+05:30'))).toBe(true);
		expect(canUndoConversion(won(), new Date('2026-03-09T00:30:00+05:30'))).toBe(false);
	});
	it('is closed while an undo is pending and on a lead that is not won', () => {
		const now = new Date('2026-03-02T10:00:00+05:30');
		expect(canUndoConversion({ ...won(), conversion_undo: 'pending' }, now)).toBe(false);
		expect(canUndoConversion({ ...won(), stage: 'negotiation' }, now)).toBe(false);
	});
});

describe('channel and campaign', () => {
	const values = {
		contact_name: 'Asha',
		phone_e164: '+919876543210',
		city: '',
		district: '',
		state_code: '' as const,
		pincode: '302001',
		business_type: '' as const,
		medicine_system: '' as const
	};

	it('go with a new lead when chosen and are left out when not', async () => {
		let m = stub({ id: U(1) }, 201);
		await createLead({ ...values, channel: 'exhibition', campaign: 'Jaipur expo' });
		expect(call(m).body).toMatchObject({ channel: 'exhibition', campaign: 'Jaipur expo' });
		m = stub({ id: U(1) }, 201);
		await createLead({ ...values, channel: '', campaign: '' });
		expect(call(m).body).not.toHaveProperty('channel');
		expect(call(m).body).not.toHaveProperty('campaign');
	});

	it('are sent on an edit only when changed, and "" clears', () => {
		const lead = { ...fakeLead({}), channel: 'phone', campaign: 'Old' };
		const same = leadPatch({ ...values, channel: 'phone', campaign: 'Old' }, lead);
		expect(same).not.toHaveProperty('channel');
		expect(same).not.toHaveProperty('campaign');
		expect(leadPatch({ ...values, channel: '', campaign: 'Old' }, lead).channel).toBe('');
	});
});

describe('the depth forms', () => {
	it('lets a contact be only a name, and refuses a bad mobile', () => {
		const ok = { name: ' Ravi ', role: '', phone_e164: '', email: '' };
		expect(leadContactSchema.parse(ok).name).toBe('Ravi');
		expect(leadContactSchema.safeParse({ ...ok, phone_e164: '123' }).success).toBe(false);
	});
	it('upper-cases a licence number and refuses an end before the start', () => {
		const v = { number: ' dl-20b/1 ', forms: [], valid_from: '2026-01-01', valid_to: '' };
		expect(leadLicenceSchema.parse(v).number).toBe('DL-20B/1');
		expect(leadLicenceSchema.safeParse({ ...v, valid_to: '2025-12-31' }).success).toBe(false);
	});
});

describe('the depth gateway', () => {
	it('merges into the survivor, naming the loser', async () => {
		const m = stub(null, 204);
		expect(await mergeLead(U(1), U(2))).toBeNull();
		expect(call(m)).toEqual({
			path: `/api/v1/crm/leads/${U(1)}/merge`,
			method: 'POST',
			body: { loser_id: U(2) }
		});
	});
	it('replaces the whole set of licences with PUT', async () => {
		const m = stub({ items: [] });
		await replaceLeadLicences(U(1), [{ number: 'DL-1', forms: ['20B'], active: true }]);
		expect(call(m)).toEqual({
			path: `/api/v1/crm/leads/${U(1)}/licences`,
			method: 'PUT',
			body: { items: [{ number: 'DL-1', forms: ['20B'], active: true }] }
		});
	});
	it('updates a contact with PATCH', async () => {
		const m = stub(null, 204);
		await updateLeadContact(U(1), U(2), { name: 'Ravi' });
		expect(call(m)).toMatchObject({
			path: `/api/v1/crm/leads/${U(1)}/contacts/${U(2)}`,
			method: 'PATCH'
		});
	});
});
