import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Api, ApiAnswer, Method } from '../../live/api.ts';
import {
	FILE_PERSON,
	STAFF_ENV,
	STAFF_ROLES,
	enrolRoster,
	ensureStaffRole,
	fileCredentials,
	newPassword,
	retireRoster,
	type Connect,
	type StaffRoster
} from '../../live/people.ts';
import { liveSpecFiles, specKey } from '../../live/state.ts';
import { fakeRole } from '../../support/fake/vitest.ts';

/**
 * The live suite's people: each spec file signs in as its own LeadKart staff person (its own allowance under Go's
 * per-member rate limit), holding the least privilege its file needs. The setup enrols them through Go's public API,
 * the teardown deactivates them, and the next run sweeps what a crashed run left active. Go is modelled below: its
 * people, roles and sessions, with the rules the suite relies on.
 */

const RUN = 'live-20261129101500';
const ADMIN = { email: 'root@leadkart.local', password: 'Root-Password-1!' };
const noSleep = { sleep: () => Promise.resolve() };

interface Member {
	id: string;
	email: string;
	password: string;
	status: 'active' | 'inactive';
	mustChange: boolean;
	roles: string[];
	deactivatedFor?: string;
}
/** Go's role, from the contract: a test names only the fields the suite reads (id, name, active, permissions). */
type Role = ReturnType<typeof fakeRole>;

/** Go, as far as the suite uses it: sign-in, change-password, users, roles. Pages of two users, to prove the cursor. */
function fakeGo() {
	let n = 0;
	const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
	const members: Member[] = [
		{ id: id(), ...ADMIN, status: 'active', mustChange: false, roles: [] }
	];
	const roles: Role[] = [fakeRole({ id: id(), name: 'SuperAdmin', hierarchy_level: 1 })];
	const sessions = new Map<string, { email: string; live: boolean }>();
	const calls: string[] = [];
	const writes: Array<{ method: string; path: string; body: unknown }> = [];
	const limited = new Map<string, number>(); // `METHOD path` -> how many 429s to answer first
	const failing = new Set<string>();

	const ok = (body: unknown, status = 200): ApiAnswer => ({ status, body });
	const refuse = (status: number, error: string): ApiAnswer => ({ status, body: { error } });
	const who = (token?: string) => {
		const s = token ? sessions.get(token) : undefined;
		return s?.live ? members.find((m) => m.email === s.email) : undefined;
	};

	const connect: Connect = (token) => {
		const reply = (method: Method, path: string, body?: unknown): ApiAnswer => {
			const key = `${method} ${path.split('?')[0]}`;
			calls.push(key);
			if (method !== 'GET') writes.push({ method, path, body });
			const left = limited.get(key) ?? 0;
			if (left > 0) {
				limited.set(key, left - 1);
				return { status: 429, retryAfterSeconds: 2, body: { error: 'rate_limited' } };
			}
			if (failing.has(key)) return refuse(500, 'internal_error');
			const b = (body ?? {}) as Record<string, string>;
			const caller = who(token);
			if (key === 'POST /api/v1/auth/login') {
				const m = members.find((x) => x.email === b.email && x.password === b.password);
				if (!m || m.status !== 'active') return refuse(401, 'invalid_credentials');
				const access = `access-${sessions.size}-${m.email}`;
				sessions.set(access, { email: m.email, live: true });
				return ok({
					access_token: access,
					refresh_token: `refresh-${access}`,
					must_change_password: m.mustChange
				});
			}
			if (key === 'POST /api/v1/auth/logout') {
				const s = sessions.get(b.refresh_token!.replace(/^refresh-/, ''));
				if (s) s.live = false;
				return ok(null, 204);
			}
			if (!caller) return refuse(401, 'unauthorized');
			if (key === 'POST /api/v1/auth/change-password') {
				if (b.current_password !== caller.password) return refuse(401, 'invalid_credentials');
				caller.password = b.new_password!;
				caller.mustChange = false;
				for (const s of sessions.values()) if (s.email === caller.email) s.live = false;
				return ok(null, 204);
			}
			// everything below is the Super Admin's
			if (caller.email !== ADMIN.email) return refuse(403, 'forbidden');
			if (key === 'GET /api/v1/users') {
				const q = new URLSearchParams(path.split('?')[1]);
				const all = members.filter(
					(m) => m.status === q.get('status') && m.email.includes(q.get('q') ?? '')
				);
				const from = Number(q.get('cursor') ?? 0);
				const page = all.slice(from, from + 2);
				const more = from + 2 < all.length;
				return ok({
					users: page.map((m) => ({ membership_id: m.id, email: m.email, status: m.status })),
					has_more: more,
					...(more ? { next_cursor: String(from + 2) } : {})
				});
			}
			if (key === 'POST /api/v1/users') {
				const m: Member = {
					id: id(),
					email: b.email!,
					password: b.password!,
					status: 'active',
					mustChange: true,
					roles: []
				};
				members.push(m);
				return ok({ membership_id: m.id, email: m.email, person_existed: false }, 201);
			}
			const user = /^\/api\/v1\/users\/([^/]+)\/(roles|deactivate)$/.exec(path);
			if (user && method === 'POST') {
				const m = members.find((x) => x.id === user[1]);
				if (!m) return refuse(404, 'user_not_found');
				if (user[2] === 'roles') m.roles.push((body as { role_id: string }).role_id);
				else {
					m.status = 'inactive';
					m.deactivatedFor = b.reason;
				}
				return ok({ membership_id: m.id, status: m.status });
			}
			if (key === 'GET /api/v1/roles') return ok({ roles: roles.filter((r) => r.is_active) });
			if (key === 'POST /api/v1/roles') {
				const r = fakeRole({
					id: id(),
					name: b.name!,
					hierarchy_level: Number(b.hierarchy_level)
				});
				roles.push(r);
				return ok({ id: r.id }, 201);
			}
			const perms = /^\/api\/v1\/roles\/([^/]+)\/permissions$/.exec(path);
			if (perms && method === 'PUT') {
				const r = roles.find((x) => x.id === perms[1])!;
				r.permissions = (body as { permissions: string[] }).permissions;
				return ok(r);
			}
			return refuse(404, 'not_registered');
		};
		const api: Api = (method, path, body) => Promise.resolve(reply(method, path, body));
		return api;
	};

	return {
		connect,
		members,
		roles,
		sessions,
		calls,
		writes,
		limited,
		failing,
		/** The Super Admin's API, signed in. */
		admin(): Api {
			const access = 'access-admin';
			sessions.set(access, { email: ADMIN.email, live: true });
			return connect(access);
		},
		member: (email: string) => members.find((m) => m.email === email)
	};
}

const staffFiles = () =>
	Object.entries(FILE_PERSON)
		.filter(([, who]) => who !== 'superadmin')
		.map(([key]) => key);

let savedEnv: NodeJS.ProcessEnv;
beforeEach(() => {
	savedEnv = { ...process.env };
	process.env.LK_LIVE_RUN_ID = RUN;
	process.env.LK_LIVE_EMAIL = ADMIN.email;
	process.env.LK_LIVE_PASSWORD = ADMIN.password;
});
afterEach(() => {
	process.env = savedEnv;
	vi.restoreAllMocks();
});

describe('who signs each spec file in', () => {
	it('every spec file on disk has a person, and no person names a file that is gone', () => {
		expect(Object.keys(FILE_PERSON).sort()).toEqual(liveSpecFiles().map(specKey).sort());
	});

	it('the Super Admin only where a file checks what only a super user sees: the full dock, and the dock in a company', () => {
		expect(
			Object.entries(FILE_PERSON)
				.filter(([, who]) => who === 'superadmin')
				.map(([key]) => key)
				.sort()
		).toEqual(['apps', 'scope']);
	});

	it('the roles are least privilege: company settings reach no other company, ownership only where the Administrator is assigned', () => {
		expect(STAFF_ROLES['company-settings'].permissions.some((p) => p.startsWith('platform.'))).toBe(
			false
		);
		const withOwnership = Object.entries(STAFF_ROLES)
			.filter(([, r]) =>
				(r.permissions as readonly string[]).includes('platform.tenants.ownership')
			)
			.map(([profile]) => profile);
		expect(withOwnership).toEqual(['ownership']);
		expect(FILE_PERSON.roles).toBe('ownership');
		for (const role of Object.values(STAFF_ROLES)) {
			expect(role.name).toMatch(/^live-staff-[a-z-]+$/);
			expect(role.permissions).not.toContain('tenant.admin');
		}
	});

	it('a staff file signs in with the password its person chose; a Super Admin file with LK_LIVE_*', () => {
		const roster: StaffRoster = {
			auth: { email: `${RUN}-staff-auth@leadkart.local`, password: 'chosen-1', membershipId: 'm1' }
		};
		const env = { ...process.env, [STAFF_ENV]: JSON.stringify(roster) };
		expect(fileCredentials('/x/tests/live/auth.live.spec.ts', env)).toEqual({
			email: roster.auth!.email,
			password: 'chosen-1'
		});
		expect(fileCredentials('C:\\x\\tests\\live\\apps.live.spec.ts', env)).toEqual(ADMIN);
	});

	it('a file with no person, or a roster the setup did not leave, fails with where to look', () => {
		expect(() => fileCredentials('/x/new.live.spec.ts', {})).toThrow(/FILE_PERSON.*people\.ts/);
		expect(() => fileCredentials('/x/auth.live.spec.ts', {})).toThrow(/LK_LIVE_STAFF/);
	});

	it('a password is random, long, and has every character class a company policy may ask for', () => {
		const a = newPassword();
		expect(a).not.toBe(newPassword());
		expect(a.length).toBeGreaterThanOrEqual(32);
		expect(a.length).toBeLessThanOrEqual(128);
		for (const cls of [/[A-Z]/, /[a-z]/, /\d/, /[^A-Za-z0-9]/]) expect(a).toMatch(cls);
	});
});

describe('the global setup enrols one staff person per spec file', () => {
	it('each with the role of its profile, exactly those permissions, and a password they chose', async () => {
		const go = fakeGo();
		const seen: StaffRoster[] = [];
		const roster = await enrolRoster(go.connect, go.admin(), RUN, (r) => seen.push(r), noSleep);

		expect(Object.keys(roster).sort()).toEqual(staffFiles().sort());
		for (const [key, person] of Object.entries(roster)) {
			const profile = FILE_PERSON[key] as keyof typeof STAFF_ROLES;
			const m = go.member(person.email)!;
			expect(person.email).toBe(`${RUN}-staff-${key}@leadkart.local`);
			expect(m.status).toBe('active');
			// the first password was the admin's; the one in the roster is the person's own, and Go no longer flags it
			expect(m.password).toBe(person.password);
			expect(m.mustChange).toBe(false);
			const role = go.roles.find((r) => r.id === m.roles[0])!;
			expect(m.roles).toHaveLength(1);
			expect(role.name).toBe(STAFF_ROLES[profile].name);
			expect([...role.permissions].sort()).toEqual([...STAFF_ROLES[profile].permissions].sort());
			expect(role.hierarchy_level).toBe(50);
		}
		// no session the setup opened for a person is left: changing the password ended it
		const staffSessions = [...go.sessions.values()].filter((s) => s.email !== ADMIN.email);
		expect(staffSessions.length).toBe(staffFiles().length);
		expect(staffSessions.every((s) => !s.live)).toBe(true);
		// one role per profile, and the roster handed on after every person (a failed setup still leaves who to retire)
		expect(go.calls.filter((c) => c === 'POST /api/v1/roles')).toHaveLength(
			new Set(staffFiles().map((k) => FILE_PERSON[k])).size
		);
		expect(seen.map((r) => Object.keys(r).length)).toEqual(staffFiles().map((_, i) => i + 1));
	});

	it('no password ever goes into what a write sends but the user and password-change bodies', async () => {
		const go = fakeGo();
		const roster = await enrolRoster(go.connect, go.admin(), RUN, () => undefined, noSleep);
		const passwords = Object.values(roster).map((p) => p.password);
		const leaks = go.writes.filter(
			(w) =>
				!['/api/v1/users', '/api/v1/auth/change-password', '/api/v1/auth/login'].includes(w.path) &&
				passwords.some((p) => JSON.stringify(w.body).includes(p))
		);
		expect(leaks).toEqual([]);
	});

	it('first deactivates the active staff people an earlier run left, and nobody else', async () => {
		const go = fakeGo();
		const left = (run: string, what: string, status: 'active' | 'inactive' = 'active'): Member => ({
			id: `left-${run}-${what}`,
			email: `${run}-${what}@leadkart.local`,
			password: 'x',
			status,
			mustChange: false,
			roles: []
		});
		go.members.push(
			left('live-20261128090000', 'staff-auth'),
			left('live-20261128090000', 'staff-roles'),
			left('live-20261127090000', 'staff-tenant-settings'),
			left('live-20261126090000', 'staff-auth', 'inactive'),
			left('live-20261128090000', 'holder') // a live-* person who is not suite staff
		);
		await enrolRoster(go.connect, go.admin(), RUN, () => undefined, noSleep);

		const deactivated = go.writes
			.filter((w) => w.path.endsWith('/deactivate'))
			.map((w) => w.path.split('/')[4]);
		expect(deactivated.sort()).toEqual(
			[
				'left-live-20261127090000-staff-tenant-settings',
				'left-live-20261128090000-staff-auth',
				'left-live-20261128090000-staff-roles'
			].sort()
		);
		expect(go.member('live-20261128090000-holder@leadkart.local')!.status).toBe('active');
		expect(go.member(ADMIN.email)!.status).toBe('active');
		expect(go.members.find((m) => m.id.includes('staff-roles'))!.deactivatedFor).toMatch(
			/earlier run/
		);
		// the sweep runs before any role changes (nobody active holds one while its permissions are put back)
		expect(
			go.calls.indexOf('POST /api/v1/users/left-live-20261128090000-staff-auth/deactivate')
		).toBeLessThan(go.calls.indexOf('GET /api/v1/roles'));
	});

	it('waits out a 429 for the Retry-After Go sent', async () => {
		const go = fakeGo();
		go.limited.set('POST /api/v1/users', 1);
		const sleep = vi.fn(() => Promise.resolve());
		await enrolRoster(go.connect, go.admin(), RUN, () => undefined, { sleep });
		expect(sleep).toHaveBeenCalledWith(2000);
		expect(go.members.filter((m) => m.email.startsWith(`${RUN}-staff-`))).toHaveLength(
			staffFiles().length
		);
	});

	it('a refusal names the call and the status, never a password', async () => {
		const go = fakeGo();
		go.failing.add('POST /api/v1/auth/change-password');
		const err = await enrolRoster(go.connect, go.admin(), RUN, () => undefined, noSleep).catch(
			(e: unknown) => e as Error
		);
		expect(err).toBeInstanceOf(Error);
		expect((err as Error).message).toBe(
			'POST /api/v1/auth/change-password answered 500 internal_error'
		);
	});
});

describe('the roles are kept across runs, one per profile', () => {
	it('an existing role with exactly its permissions is used as it is', async () => {
		const go = fakeGo();
		go.roles.push(
			fakeRole(
				{
					id: 'kept',
					name: STAFF_ROLES.members.name,
					permissions: [...STAFF_ROLES.members.permissions].reverse()
				},
				{ lenient: true }
			)
		);
		expect(await ensureStaffRole(go.admin(), STAFF_ROLES.members, noSleep)).toBe('kept');
		expect(go.writes).toEqual([]);
	});

	it('an existing role whose permissions drifted gets exactly its set back', async () => {
		const go = fakeGo();
		go.roles.push(
			fakeRole(
				{
					id: 'drifted',
					name: STAFF_ROLES.roles.name,
					permissions: ['platform.tenants.view', 'platform.tenants.manage']
				},
				{ lenient: true }
			)
		);
		expect(await ensureStaffRole(go.admin(), STAFF_ROLES.roles, noSleep)).toBe('drifted');
		expect(go.writes).toEqual([
			{
				method: 'PUT',
				path: '/api/v1/roles/drifted/permissions',
				body: { permissions: [...STAFF_ROLES.roles.permissions] }
			}
		]);
	});

	it('an inactive role of the same name is left inactive: a new one is made', async () => {
		const go = fakeGo();
		go.roles.push(
			fakeRole(
				{ id: 'retired', name: STAFF_ROLES.ownership.name, is_active: false },
				{ lenient: true }
			)
		);
		const id = await ensureStaffRole(go.admin(), STAFF_ROLES.ownership, noSleep);
		expect(id).not.toBe('retired');
		expect(go.roles.find((r) => r.id === 'retired')!.is_active).toBe(false);
	});
});

describe("the global teardown deactivates the run's people", () => {
	it('every one, then signs the Super Admin out; one that fails is reported and the rest still go', async () => {
		const go = fakeGo();
		const roster = await enrolRoster(go.connect, go.admin(), RUN, () => undefined, noSleep);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const first = Object.values(roster)[0]!;
		go.failing.add(`POST /api/v1/users/${first.membershipId}/deactivate`);

		await retireRoster(go.connect, ADMIN, roster, noSleep);

		for (const person of Object.values(roster).slice(1)) {
			expect(go.member(person.email)!.status).toBe('inactive');
			expect(go.member(person.email)!.deactivatedFor).toBe('live suite: end of run');
		}
		expect(go.member(first.email)!.status).toBe('active');
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0]![0])).toContain(first.email);
		expect(String(warn.mock.calls[0]![0])).not.toContain(first.password);
		expect(go.calls.at(-1)).toBe('POST /api/v1/auth/logout');
		// the teardown's own Super Admin session is over
		expect(
			[...go.sessions.entries()].filter(
				([t, s]) => t !== 'access-admin' && s.email === ADMIN.email && s.live
			)
		).toEqual([]);
	});

	it('an empty roster (the setup enrolled nobody) signs nobody in', async () => {
		const go = fakeGo();
		await retireRoster(go.connect, ADMIN, {}, noSleep);
		expect(go.calls).toEqual([]);
	});
});
