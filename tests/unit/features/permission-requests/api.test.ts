import { afterEach, describe, expect, it, vi } from 'vitest';
import { fake, fakePermissionRequest } from '../../../support/fake/vitest.ts';
import { CreatePermissionRequestResponse } from '../../../../src/lib/api/generated/openapi-zod.ts';
import {
	approvePermissionRequest,
	cancelPermissionRequest,
	denyPermissionRequest,
	createPermissionRequest,
	listPermissionRequests
} from '#lib/features/permission-requests/api.ts';

afterEach(() => vi.unstubAllGlobals());

describe('permission-requests gateway', () => {
	it('sends page_size (not limit) and returns a Page', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(
				JSON.stringify({ requests: [], sort: 'created:asc', has_more: true, next_cursor: 'c2' }),
				{
					status: 200,
					headers: { 'content-type': 'application/json' }
				}
			)
		);
		vi.stubGlobal('fetch', fetchMock);
		const page = await listPermissionRequests({ role: 'approver', page_size: 20 });
		expect(fetchMock.mock.calls[0]![0]).toBe(
			'/api/v1/permission-requests?role=approver&page_size=20'
		);
		expect(page).toEqual({
			items: [],
			has_more: true,
			next_cursor: 'c2',
			meta: { sort: 'created:asc' }
		});
	});
});

// ADR 0074: a decision answers the request as GET returns it, or 204 when the caller cannot read it
describe.each([
	['approve', () => approvePermissionRequest('r1', {})],
	['deny', () => denyPermissionRequest('r1', { decision_reason: 'not now' })],
	['cancel', () => cancelPermissionRequest('r1')]
])('%s', (verb, call) => {
	const request = fakePermissionRequest({
		id: '00000000-0000-4000-8000-0000000000b1',
		state: 'approved'
	});
	it('200: the request, parsed', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(JSON.stringify(request), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);
		vi.stubGlobal('fetch', fetchMock);
		await expect(call()).resolves.toMatchObject({ id: request.id, state: 'approved' });
		expect(fetchMock.mock.calls[0]![0]).toBe(`/api/v1/permission-requests/r1/${verb}`);
	});
	it('204: null, not a SchemaError', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
		await expect(call()).resolves.toBeNull();
	});
});

describe('createPermissionRequest', () => {
	const req = { permission: 'crm.leads.export', duration_days: 7, reason: 'A quarter-end export' };

	it('204 (Go has nothing to show the caller) is a success, not a SchemaError', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
		await expect(createPermissionRequest(req)).resolves.toBeNull();
	});

	it('201 with the created request is parsed', async () => {
		const body = fake(CreatePermissionRequestResponse, {
			request_id: '00000000-0000-4000-8000-000000000b01',
			status: 'pending'
		});
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(
				new Response(JSON.stringify(body), {
					status: 201,
					headers: { 'content-type': 'application/json' }
				})
			)
		);
		await expect(createPermissionRequest(req)).resolves.toMatchObject(body);
	});
});

describe('the approver queue (§5bs)', () => {
	it('sends the sort, each requester and the days', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ requests: [], sort: 'created:desc', has_more: false }), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);
		vi.stubGlobal('fetch', fetchMock);
		await listPermissionRequests({
			role: 'approver',
			sort: 'created:desc',
			requester: ['m1', 'm2'],
			created_from: '2026-12-01',
			created_to: '2026-12-19'
		});
		expect(fetchMock.mock.calls[0]![0]).toBe(
			'/api/v1/permission-requests?role=approver&sort=created%3Adesc&requester=m1&requester=m2&created_from=2026-12-01&created_to=2026-12-19'
		);
	});
});
