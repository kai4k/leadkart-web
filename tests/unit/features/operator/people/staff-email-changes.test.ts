import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeEmailChangeRequest } from '../../../../support/fake/vitest.ts';
import {
	approveStaffEmailChange,
	denyStaffEmailChange,
	getStaffEmailChangeRequest,
	listStaffEmailChangeRequests
} from '#lib/features/operator/people/api.ts';

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

// LeadKart staff's queue of the email-change requests no company admin can decide (ADR 0078)
describe('LeadKart staff email-change queue gateway', () => {
	it('lists the platform queue as a page', async () => {
		const fetchMock = vi
			.fn()
			.mockImplementation(() => Promise.resolve(json({ requests: [], has_more: false })));
		vi.stubGlobal('fetch', fetchMock);
		await expect(listStaffEmailChangeRequests({ cursor: 'c2' })).resolves.toEqual({
			items: [],
			has_more: false
		});
		expect(fetchMock.mock.calls[0]![0]).toContain('/api/v1/platform/email-change-requests?');
		expect(fetchMock.mock.calls[0]![0]).toContain('cursor=c2');
	});

	it('asks for every pending request by default and narrows by approver on request', async () => {
		const fetchMock = vi
			.fn()
			.mockImplementation(() => Promise.resolve(json({ requests: [], has_more: false })));
		vi.stubGlobal('fetch', fetchMock);
		await listStaffEmailChangeRequests({});
		await listStaffEmailChangeRequests({ approver: 'platform' });
		await listStaffEmailChangeRequests({ approver: 'company' });
		const asked = fetchMock.mock.calls.map((c) => String(c[0]));
		expect(asked[0]).not.toContain('approver=');
		expect(asked[1]).toContain('approver=platform');
		expect(asked[2]).toContain('approver=company');
	});

	it.each([
		[
			'approve',
			'/api/v1/platform/email-change-requests/r1/approve',
			() => approveStaffEmailChange('r1')
		],
		[
			'deny',
			'/api/v1/platform/email-change-requests/r1/deny',
			() => denyStaffEmailChange('r1', 'not now')
		]
	])('%s: the decided request, or null on 204', async (_verb, path, call) => {
		const decided = fakeEmailChangeRequest({ state: 'approved', decided_by_staff: true });
		const fetchMock = vi
			.fn()
			.mockImplementationOnce(() => Promise.resolve(json(decided)))
			.mockImplementationOnce(() => Promise.resolve(new Response(null, { status: 204 })));
		vi.stubGlobal('fetch', fetchMock);
		await expect(call()).resolves.toMatchObject({ id: decided.id, decided_by_staff: true });
		expect(fetchMock.mock.calls[0]![0]).toBe(path);
		expect(fetchMock.mock.calls[0]![1].method).toBe('POST');
		await expect(call()).resolves.toBeNull();
	});

	it('reads one request by its id, any state', async () => {
		const request = fakeEmailChangeRequest({ state: 'approved' });
		const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json(request)));
		vi.stubGlobal('fetch', fetchMock);
		await expect(getStaffEmailChangeRequest('r1')).resolves.toMatchObject({ id: request.id });
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/platform/email-change-requests/r1');
	});

	it('deny sends the reason', async () => {
		const fetchMock = vi
			.fn()
			.mockImplementation(() => Promise.resolve(json(fakeEmailChangeRequest({ state: 'denied' }))));
		vi.stubGlobal('fetch', fetchMock);
		await denyStaffEmailChange('r1', 'Not the owner');
		expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({
			decision_reason: 'Not the owner'
		});
	});
});
