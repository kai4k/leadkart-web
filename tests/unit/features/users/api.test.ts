import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConflictError, SchemaError, ValidationError } from '#lib/api/api-errors.ts';
import {
	assignManager,
	assignRole,
	createUser,
	markMemberLeft,
	switchOffMember,
	activateMembers,
	listAllUsers,
	listUsersPage,
	removeManager,
	replacePermissionOverrides,
	revokeRole,
	searchMembers,
	updateMemberProfile
} from '#lib/features/users/api.ts';
import { ActivateUsersResponse } from '../../../../src/lib/api/generated/openapi-zod.ts';
import { fake, fakeMember, fakeMemberHit } from '../../../support/fake/vitest.ts';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const user = (n: number) =>
	fakeMember(
		{
			membership_id: uuid(n),
			email: `u${n}@example.com`,
			first_name: 'A',
			last_name: 'B',
			status: 'active',
			role_ids: []
		},
		{ include: [] }
	);
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' }
	});

afterEach(() => vi.unstubAllGlobals());

describe("the directory search is Go's (C3-2)", () => {
	it('sends q with the page, so the search reaches every member, not the rows loaded', async () => {
		const fetchMock = vi.fn().mockResolvedValue(json({ users: [], has_more: false }));
		vi.stubGlobal('fetch', fetchMock);
		await listUsersPage({ page_size: 50 }, undefined, 'active', { q: 'meera' });
		const url = new URL(fetchMock.mock.calls[0]![0] as string, 'http://x');
		expect(url.searchParams.get('q')).toBe('meera');
	});

	it("carries the first page's status counts as its meta: the chips need no second read (RW3-M3, RW4-M1)", async () => {
		vi.stubGlobal(
			'fetch',
			vi
				.fn()
				.mockResolvedValue(
					json({ users: [], has_more: false, status_counts: { active: 40, inactive: 3, left: 1 } })
				)
		);
		const page = await listUsersPage({ page_size: 50 }, undefined, 'active', { q: 'meera' });
		expect(page.meta).toEqual({ active: 40, inactive: 3, left: 1 });
	});
});

describe('createUser: Go answers the DTO, an id, or nothing (204), by what the caller may read', () => {
	const req = { email: 'a@b.co', first_name: 'A', last_name: 'B', password: 'Str0ng-Passw0rd!' };

	it('201 {id} (created, but the caller cannot read the member): parsed, not a SchemaError', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ id: uuid(2) }, 201)));
		await expect(createUser(req)).resolves.toMatchObject({ id: uuid(2) });
	});

	it('201 with the member DTO: parsed', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(user(3), 201)));
		await expect(createUser(req)).resolves.toMatchObject({ membership_id: uuid(3) });
	});

	it('204: null, not a SchemaError (the member was created)', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
		await expect(createUser(req)).resolves.toBeNull();
	});

	it("Go's field-less 422 password_breached lands on the initial-password field (review PSR-M6)", async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(json({ error: 'password_breached', message: 'x' }, 422))
		);
		const err = await createUser(req).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ValidationError);
		expect((err as ValidationError).fields).toEqual({ password: 'password_breached' });
		expect((err as ValidationError).code).toBe('password_breached');
	});

	it("a mobile is sent when given, a blank one left out; another member's is 409 mobile_taken on the field", async () => {
		const fetch = vi.fn().mockImplementation(() => Promise.resolve(json({ id: uuid(2) }, 201)));
		vi.stubGlobal('fetch', fetch);
		await createUser({ ...req, mobile: '+919876500001' });
		await createUser({ ...req, mobile: '' });
		const bodies = fetch.mock.calls.map(([, init]) =>
			JSON.parse((init as RequestInit).body as string)
		);
		expect(bodies[0].mobile).toBe('+919876500001');
		expect(bodies[1]).not.toHaveProperty('mobile');

		vi.stubGlobal(
			'fetch',
			vi
				.fn()
				.mockResolvedValue(
					json({ error: 'mobile_taken', errors: { mobile: ['mobile_taken'] } }, 409)
				)
		);
		const err = await createUser({ ...req, mobile: '+919876500001' }).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ConflictError);
		expect((err as ConflictError).fields).toEqual({ mobile: 'mobile_taken' });
	});

	it('another field-less 422 stays field-less (the banner says it)', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(json({ error: 'user_invalid', message: 'x' }, 422))
		);
		const err = await createUser(req).catch((e: unknown) => e);
		expect((err as ValidationError).fields).toEqual({});
	});
});

describe('users gateway', () => {
	it('listAllUsers follows next_cursor with page_size=200', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(json({ users: [user(1)], has_more: true, next_cursor: 'n1' }))
			.mockResolvedValueOnce(json({ users: [user(2)], has_more: false }));
		vi.stubGlobal('fetch', fetchMock);
		const all = await listAllUsers();
		expect(all.items.map((u) => u.membership_id)).toEqual([uuid(1), uuid(2)]);
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/users?page_size=200');
		expect(fetchMock.mock.calls[1]![0]).toBe('/api/v1/users?cursor=n1&page_size=200');
	});

	it('listAllUsers has no page cap: a report left out would never be moved off a leaver', async () => {
		let n = 0;
		vi.stubGlobal(
			'fetch',
			vi.fn(() => {
				n += 1;
				return Promise.resolve(
					json({ users: [user(n)], has_more: n < 60, next_cursor: n < 60 ? `n${n}` : undefined })
				);
			})
		);
		expect((await listAllUsers()).items).toHaveLength(60);
	});

	it('listAllUsers asks Go for the status the page shows, and returns the status counts of the first page', async () => {
		const fetchMock = vi
			.fn()
			.mockImplementation(() =>
				Promise.resolve(
					json({ users: [], has_more: false, status_counts: { active: 4, inactive: 2, left: 1 } })
				)
			);
		vi.stubGlobal('fetch', fetchMock);
		const inactive = await listAllUsers('inactive');
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/users?page_size=200&status=inactive');
		expect(inactive.counts).toEqual({ active: 4, inactive: 2, left: 1 });
		await listAllUsers('all');
		expect(fetchMock.mock.calls[1]![0]).toBe('/api/v1/users?page_size=200&status=all');
	});

	it('the counts come from the first page: a later page that carries others does not replace them', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(
				json({
					users: [user(1)],
					has_more: true,
					next_cursor: 'n1',
					status_counts: { active: 4, inactive: 2, left: 1 }
				})
			)
			.mockResolvedValueOnce(
				json({
					users: [user(2)],
					has_more: false,
					status_counts: { active: 99, inactive: 99, left: 99 }
				})
			);
		vi.stubGlobal('fetch', fetchMock);
		expect((await listAllUsers()).counts).toEqual({ active: 4, inactive: 2, left: 1 });
	});

	it('the default read sends no status (Go answers active members) and counts are optional', async () => {
		const fetchMock = vi.fn().mockResolvedValue(json({ users: [], has_more: false }));
		vi.stubGlobal('fetch', fetchMock);
		const all = await listAllUsers();
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/users?page_size=200');
		expect(all.counts).toBeUndefined();
	});

	it('searchMembers asks the picker route for 20, with the text trimmed, and reads display_name and designation', async () => {
		const fetchMock = vi.fn().mockImplementation(() =>
			Promise.resolve(
				json({
					members: [
						fakeMemberHit({
							membership_id: uuid(1),
							display_name: 'Asha Verma',
							designation: 'Sales'
						})
					]
				})
			)
		);
		vi.stubGlobal('fetch', fetchMock);
		const res = await searchMembers('  asha ');
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/users/search?q=asha&limit=20');
		expect(res.members[0]).toMatchObject({ display_name: 'Asha Verma', designation: 'Sales' });
	});

	it("asks Go's `for=tasks` picker for a task's owner (the request C-1 is served as `for`, not `purpose`)", async () => {
		const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json({ members: [] })));
		vi.stubGlobal('fetch', fetchMock);
		await searchMembers('asha', undefined, 'task');
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/users/search?q=asha&limit=20&for=tasks');
	});

	it('markMemberLeft posts to departures', async () => {
		const fetchMock = vi.fn().mockResolvedValue(json(user(5)));
		vi.stubGlobal('fetch', fetchMock);
		await markMemberLeft(uuid(5), { reason: 'left' });
		expect(fetchMock.mock.calls[0]![0]).toBe(`/api/v1/users/${uuid(5)}/departures`);
		expect(fetchMock.mock.calls[0]![1].method).toBe('POST');
	});

	it('switchOffMember posts the reason to switch-offs', async () => {
		const fetchMock = vi.fn().mockResolvedValue(json(user(5)));
		vi.stubGlobal('fetch', fetchMock);
		await switchOffMember(uuid(5), 'on leave');
		expect(fetchMock.mock.calls[0]![0]).toBe(`/api/v1/users/${uuid(5)}/switch-offs`);
		expect(fetchMock.mock.calls[0]![1].method).toBe('POST');
		expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ reason: 'on leave' });
	});

	it('switchOffMember answers null on 204', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
		expect(await switchOffMember(uuid(5), 'x')).toBeNull();
	});

	it('activateMembers posts the request to activations and answers the outcome', async () => {
		const answer = fake(ActivateUsersResponse, { activated: [], skipped: [] });
		const fetchMock = vi.fn().mockResolvedValue(json(answer));
		vi.stubGlobal('fetch', fetchMock);
		await expect(activateMembers({ membership_ids: [uuid(5)], reason: 'back' })).resolves.toEqual(
			answer
		);
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/users/activations');
		expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({
			membership_ids: [uuid(5)],
			reason: 'back'
		});
	});

	// ADR 0074: every member write answers the member as GET returns it, or 204 when the caller cannot read it
	describe.each([
		['markMemberLeft', () => markMemberLeft('m1', { reason: 'left' })],
		['assignRole', () => assignRole('m1', { role_id: uuid(7) })],
		['revokeRole', () => revokeRole('m1', uuid(7))],
		[
			'replacePermissionOverrides',
			() => replacePermissionOverrides('m1', { overrides_version: 'v1', granted: [], revoked: [] })
		],
		['assignManager', () => assignManager('m1', { manager_id: uuid(8) })],
		['removeManager', () => removeManager('m1')],
		[
			'updateMemberProfile',
			() =>
				updateMemberProfile('m1', {
					designation: '',
					department: '',
					status_message: '',
					mobile: '+919876500001'
				})
		]
	])('%s', (_name, call) => {
		it('200: the member, parsed', async () => {
			vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(user(5))));
			await expect(call()).resolves.toMatchObject({ membership_id: uuid(5), designation: '' });
		});
		it('204: null, not a SchemaError (the write committed)', async () => {
			vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
			await expect(call()).resolves.toBeNull();
		});
		it('a body that is not a member is a SchemaError', async () => {
			vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ membership_id: 5 })));
			await expect(call()).rejects.toBeInstanceOf(SchemaError);
		});
	});

	// lane OW: an admin sets another member's mobile; the profile is a full replace, so the rest travels as read
	it('updateMemberProfile PATCHes the member’s profile with the whole body', async () => {
		const fetchMock = vi.fn().mockResolvedValue(json(user(5)));
		vi.stubGlobal('fetch', fetchMock);
		const body = { designation: 'MR', department: 'Sales', status_message: '', mobile: '' };
		await updateMemberProfile(uuid(5), body);
		expect(fetchMock.mock.calls[0]![0]).toBe(`/api/v1/users/${uuid(5)}/profile`);
		expect(fetchMock.mock.calls[0]![1].method).toBe('PATCH');
		expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual(body);
	});

	it('a 403 from a mutation surfaces code and message, not a schema failure', async () => {
		vi.stubGlobal(
			'fetch',
			vi
				.fn()
				.mockResolvedValue(
					json(
						{ error: 'self_modification_forbidden', message: 'You cannot deactivate yourself' },
						403
					)
				)
		);
		await expect(markMemberLeft('m1', { reason: 'x' })).rejects.toMatchObject({
			status: 403,
			code: 'self_modification_forbidden',
			message: "You can't make this change to your own account."
		});
	});
});

describe('full-replace bodies (Go answers 400 invalid_body when a field is missing or null)', () => {
	const sent = () => {
		const fetchMock = vi
			.fn()
			.mockImplementation(() => Promise.resolve(new Response(null, { status: 204 })));
		vi.stubGlobal('fetch', fetchMock);
		return () => JSON.parse(String(fetchMock.mock.calls[0]![1].body)) as unknown;
	};

	it('PATCH /users/{id}/permission-overrides always carries granted AND revoked, empty arrays included', async () => {
		const body = sent();
		await replacePermissionOverrides('m1', {
			overrides_version: 'v1',
			granted: [],
			revoked: ['crm.leads.delete']
		});
		expect(body()).toEqual({
			overrides_version: 'v1',
			granted: [],
			revoked: ['crm.leads.delete']
		});
	});
});
