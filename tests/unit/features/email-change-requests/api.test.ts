import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeEmailChangeRequest } from '../../../support/fake/vitest.ts';
import {
	approveEmailChange,
	denyEmailChange,
	listEmailChangeRequests,
	requestEmailChange,
	withdrawEmailChange
} from '#lib/features/email-change-requests/api.ts';

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('email-change requests gateway', () => {
	it('lists the caller-side box by role, then the staff queue, as pages', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(json({ requests: [], has_more: true, next_cursor: 'c2' }));
		vi.stubGlobal('fetch', fetchMock);
		const page = await listEmailChangeRequests({ role: 'approver' });
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/email-change-requests?role=approver');
		expect(page).toEqual({ items: [], has_more: true, next_cursor: 'c2' });
	});

	it('posts the request to the own route and answers the request, its id alone, or null', async () => {
		const request = fakeEmailChangeRequest({ state: 'pending', new_email: 'new@example.in' });
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(json(request, 201))
			.mockResolvedValueOnce(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', fetchMock);
		const made = await requestEmailChange({
			new_email: 'new@example.in',
			reason: 'Left the old firm'
		});
		expect(made).toMatchObject({ id: request.id });
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/email-change-requests');
		expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({
			new_email: 'new@example.in',
			reason: 'Left the old firm'
		});
		await expect(requestEmailChange({ new_email: 'a@b.in', reason: 'x' })).resolves.toBeNull();
	});
});

// ADR 0074: a decision answers the request as GET returns it, or 204 when the caller cannot read it
describe.each([
	['approve', '/api/v1/email-change-requests/r1/approve', () => approveEmailChange('r1')],
	['deny', '/api/v1/email-change-requests/r1/deny', () => denyEmailChange('r1', 'not now')],
	['withdraw', '/api/v1/email-change-requests/r1/cancel', () => withdrawEmailChange('r1')]
])('%s', (_name, path, call) => {
	it('200: the request, parsed; 204: null', async () => {
		const request = fakeEmailChangeRequest({ state: 'approved' });
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(json(request))
			.mockResolvedValueOnce(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', fetchMock);
		await expect(call()).resolves.toMatchObject({ id: request.id, state: 'approved' });
		expect(fetchMock.mock.calls[0]![0]).toBe(path);
		expect(fetchMock.mock.calls[0]![1].method).toBe('POST');
		await expect(call()).resolves.toBeNull();
	});
});
