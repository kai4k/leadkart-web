import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Api, ApiAnswer, Method } from '../../live/api.ts';
import {
	enrolRoster,
	enrolStaff,
	ensureStaffRole,
	mfaSecretFor,
	retireRoster,
	signInToGo,
	type Connect
} from '../../live/enrolment.ts';
import { FILE_PERSON, STAFF_ROLES, type StaffRole, type StaffRoster } from '../../live/people.ts';
import { MfaSecretResponse } from '#lib/api/generated/contract/auth.ts';
import { fake, fakeRole } from '../../support/fake/vitest.ts';

/**
 * The live suite's writes for its people: the setup enrols one staff person per spec file through Go's public API, the
 * teardown switches them off, and the next run sweeps what a crashed run left active. Go is modelled below: its
 * people, roles and sessions, with the rules the suite relies on.
 */

const RUN = 'live-20261129101500';
/** The clock of the run above: its setup starts at its own stamp. */
const RUN_STARTS = Date.UTC(2026, 10, 29, 10, 15, 0);
const HOUR = 3_600_000;
const ADMIN = { email: 'root@leadkart.local', password: 'Root-Password-1!' };
const noSleep = { sleep: () => Promise.resolve(), now: () => RUN_STARTS };
/** Go's code, as modelled: never a wait for a real 30 s step. */
const CODE = '123456';
const factor = { ...noSleep, totp: () => Promise.resolve(CODE) };
const SECRET = 'JBSWY3DPEHPK3PXP';
/** Go's level for the suite's roles: the least authority there is in the platform company. */
const LEAST = 99;

interface Member {
	id: string;
	email: string;
	password: string;
	status: 'active' | 'inactive';
	mustChange: boolean;
	roles: string[];
	switchedOffFor?: string;
	enrolled?: boolean;
}
/** Go's role, from the contract: a test names only the fields the suite reads (id, name, level, flags, permissions). */
type Role = ReturnType<typeof fakeRole>;

/** Go, as far as the suite uses it: sign-in, change-password, users, roles. Pages of two users, to prove the cursor. */
function fakeGo(mode: 'optional' | 'required' = 'optional') {
	let n = 0;
	const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
	const members: Member[] = [
		{ id: id(), ...ADMIN, status: 'active', mustChange: false, roles: [] }
	];
	const roles: Role[] = [
		fakeRole({ id: id(), name: 'SuperAdmin', hierarchy_level: 1, is_super_admin: true })
	];
	const sessions = new Map<string, { email: string; live: boolean }>();
	const calls: string[] = [];
	const writes: Array<{ method: string; path: string; body: unknown }> = [];
	const limited = new Map<string, number>(); // `METHOD path` -> how many 429s to answer first
	const failing = new Set<string>();
	const absent = new Set<string>(); // `METHOD path` -> a member Go does not know: 404 user_not_found
	const gone = new Set<string>(); // `METHOD path` -> a route Go no longer has: 404 with no error code
	const stepped = new Set<string>(); // access tokens a code stepped up

	const ok = (body: unknown, status = 200): ApiAnswer => ({ status, body });
	const refuse = (status: number, error: string): ApiAnswer => ({ status, body: { error } });
	const who = (token?: string) => {
		const s = token ? sessions.get(token) : undefined;
		return s?.live ? members.find((m) => m.email === s.email) : undefined;
	};

	const open = (m: Member) => {
		const access = `access-${sessions.size}-${m.email}`;
		sessions.set(access, { email: m.email, live: true });
		return {
			access_token: access,
			refresh_token: `refresh-${access}`,
			must_change_password: m.mustChange
		};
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
			if (absent.has(key.replace(/\/users\/[^/]+\//, '/users/:id/')))
				return refuse(404, 'user_not_found');
			if (gone.has(key.replace(/\/users\/[^/]+\//, '/users/:id/')))
				return { status: 404, body: null };
			const b = (body ?? {}) as Record<string, string>;
			const caller = who(token);
			if (key === 'POST /api/v1/auth/login') {
				const m = members.find((x) => x.email === b.email && x.password === b.password);
				if (!m || m.status !== 'active') return refuse(401, 'invalid_credentials');
				if (mode === 'required') {
					const error = m.enrolled ? 'mfa_required' : 'mfa_enrolment_required';
					return { status: 403, body: { error, mfa_token: `mfa:${m.email}` } };
				}
				return ok(open(m));
			}
			if (path.startsWith('/api/v1/auth/login/mfa')) {
				const m = members.find((x) => `mfa:${x.email}` === b.mfa_token)!;
				if (path === '/api/v1/auth/login/mfa/enrolment')
					return ok(fake(MfaSecretResponse, { secret: SECRET, otpauth_uri: 'otpauth://totp/x' }));
				if (b.code !== CODE) return refuse(403, 'mfa_code_invalid');
				if (path === '/api/v1/auth/login/mfa') return ok(open(m));
				m.enrolled = true;
				return ok({ recovery_codes: ['aaaaa-bbbbb'], session: open(m) });
			}
			if (key === 'POST /api/v1/auth/logout') {
				const s = sessions.get(b.refresh_token!.replace(/^refresh-/, ''));
				if (s) s.live = false;
				return ok(null, 204);
			}
			if (!caller) return refuse(401, 'unauthorized');
			if (key === 'POST /api/v1/auth/step-up') {
				if (b.code !== CODE) return refuse(403, 'mfa_code_invalid');
				const access = `stepped-${token}`;
				sessions.get(token!)!.live = false;
				sessions.set(access, { email: caller.email, live: true });
				stepped.add(access);
				return ok({ access_token: access });
			}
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
				return ok({ membership_id: m.id, email: m.email }, 201);
			}
			const user = /^\/api\/v1\/users\/([^/]+)\/(roles|switch-offs)$/.exec(path);
			if (user && method === 'POST') {
				const m = members.find((x) => x.id === user[1]);
				if (!m) return refuse(404, 'user_not_found');
				if (user[2] === 'roles') m.roles.push((body as { role_id: string }).role_id);
				else {
					m.status = 'inactive';
					m.switchedOffFor = b.reason;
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
			const one = /^\/api\/v1\/roles\/([^/]+)$/.exec(path);
			if (one && method === 'PATCH') {
				const r = roles.find((x) => x.id === one[1])!;
				r.hierarchy_level = (body as { hierarchy_level: number }).hierarchy_level;
				return ok(r);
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
		stepped,
		members,
		roles,
		sessions,
		calls,
		writes,
		limited,
		gone,
		absent,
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

/** A person some run left behind: `<run>-<what>@leadkart.local`. */
const left = (run: string, what: string, status: 'active' | 'inactive' = 'active'): Member => ({
	id: `left-${run}-${what}`,
	email: `${run}-${what}@leadkart.local`,
	password: 'x',
	status,
	mustChange: false,
	roles: []
});

/** The membership ids the sweep switched off. */
const switchedOffIds = (go: ReturnType<typeof fakeGo>) =>
	go.writes.filter((w) => w.path.endsWith('/switch-offs')).map((w) => w.path.split('/')[4]);

const staffFiles = () =>
	Object.entries(FILE_PERSON)
		.filter(([, who]) => who !== 'superadmin')
		.map(([key]) => key);

let savedEnv: NodeJS.ProcessEnv;
beforeEach(() => {
	savedEnv = { ...process.env };
	process.env.LK_LIVE_RUN_ID = RUN;
});
afterEach(() => {
	process.env = savedEnv;
	vi.restoreAllMocks();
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
			// Go's levels run 1 (most authority) to 99: the suite's people rank nobody in the platform company, except
			// where an admin-tier permission needs the Administrator level (10)
			const level: number | undefined = (STAFF_ROLES[profile] as StaffRole).level;
			expect(role.hierarchy_level).toBe(level ?? LEAST);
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

	it('first switches off the active staff people an earlier run left, and nobody else', async () => {
		const go = fakeGo();
		go.members.push(
			left('live-20261128090000', 'staff-auth'),
			left('live-20261128090000', 'staff-roles'),
			left('live-20261127090000', 'staff-tenant-settings'),
			left('live-20261126090000', 'staff-auth', 'inactive'),
			left('live-20261128090000', 'holder'), // a live-* person who is not suite staff
			left(RUN, 'staff-earlier-try') // this very run's (a setup run twice with one run id): never swept
		);
		await enrolRoster(go.connect, go.admin(), RUN, () => undefined, noSleep);

		expect(switchedOffIds(go).sort()).toEqual(
			[
				'left-live-20261127090000-staff-tenant-settings',
				'left-live-20261128090000-staff-auth',
				'left-live-20261128090000-staff-roles'
			].sort()
		);
		expect(go.member(`${RUN}-staff-earlier-try@leadkart.local`)!.status).toBe('active');
		expect(go.member('live-20261128090000-holder@leadkart.local')!.status).toBe('active');
		expect(go.member(ADMIN.email)!.status).toBe('active');
		expect(go.members.find((m) => m.id.includes('staff-roles'))!.switchedOffFor).toMatch(
			/earlier run/
		);
		// the sweep runs before any role changes (nobody active holds one while its permissions are put back)
		expect(
			go.calls.indexOf('POST /api/v1/users/left-live-20261128090000-staff-auth/switch-offs')
		).toBeLessThan(go.calls.indexOf('GET /api/v1/roles'));
	});

	it("the run's own people are never swept, whatever the clock says", async () => {
		const go = fakeGo();
		go.members.push(left(RUN, 'staff-earlier-try'));
		await enrolRoster(go.connect, go.admin(), RUN, () => undefined, {
			...noSleep,
			now: () => RUN_STARTS + 3 * HOUR
		});
		expect(switchedOffIds(go)).not.toContain(`left-${RUN}-staff-earlier-try`);
	});

	// another machine, or a re-run while one is still going, shares the same Go: its people are in use
	it('a run younger than two hours is still going: its people are left alone; an older one is swept', async () => {
		const go = fakeGo();
		go.members.push(
			left('live-20261129093000', 'staff-auth'), // 45 minutes before this run
			left('live-20261129081400', 'staff-roles') // 2 hours and 1 minute before
		);
		await enrolRoster(go.connect, go.admin(), RUN, () => undefined, noSleep);
		expect(switchedOffIds(go)).toEqual(['left-live-20261129081400-staff-roles']);
		expect(go.member('live-20261129093000-staff-auth@leadkart.local')!.status).toBe('active');
	});

	it('a leftover Go refuses is reported, and the rest are still swept and the setup goes on', async () => {
		const go = fakeGo();
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		go.members.push(
			left('live-20261128090000', 'staff-auth'),
			left('live-20261128090000', 'staff-roles')
		);
		go.failing.add('POST /api/v1/users/left-live-20261128090000-staff-auth/switch-offs');
		const roster = await enrolRoster(go.connect, go.admin(), RUN, () => undefined, noSleep);

		expect(Object.keys(roster).sort()).toEqual(staffFiles().sort());
		expect(go.member('live-20261128090000-staff-roles@leadkart.local')!.status).toBe('inactive');
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0]![0])).toContain(
			'live-20261128090000-staff-auth@leadkart.local'
		);
	});

	it('waits out a 429 for the Retry-After Go sent', async () => {
		const go = fakeGo();
		go.limited.set('POST /api/v1/users', 1);
		const sleep = vi.fn(() => Promise.resolve());
		await enrolRoster(go.connect, go.admin(), RUN, () => undefined, { ...noSleep, sleep });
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
	/**
	 * A role an earlier run left at Go, built by the generator: the suite's name and permissions for `role` at the staff
	 * level, and what the test says differs.
	 */
	const kept = (go: ReturnType<typeof fakeGo>, role: StaffRole, differs: Partial<Role> = {}) => {
		const r = fakeRole({
			name: role.name,
			permissions: [...role.permissions],
			hierarchy_level: LEAST,
			...differs
		});
		go.roles.push(r);
		return r;
	};

	it('an existing role with exactly its permissions and the staff level is used as it is', async () => {
		const go = fakeGo();
		const role = kept(go, STAFF_ROLES.members, {
			permissions: [...STAFF_ROLES.members.permissions].reverse()
		});
		expect(await ensureStaffRole(go.admin(), STAFF_ROLES.members, noSleep)).toBe(role.id);
		expect(go.writes).toEqual([]);
	});

	it('an existing role whose permissions drifted gets exactly its set back', async () => {
		const go = fakeGo();
		const role = kept(go, STAFF_ROLES.roles, {
			permissions: ['platform.tenants.view', 'platform.tenants.manage']
		});
		expect(await ensureStaffRole(go.admin(), STAFF_ROLES.roles, noSleep)).toBe(role.id);
		expect(go.writes).toEqual([
			{
				method: 'PUT',
				path: `/api/v1/roles/${role.id}/permissions`,
				body: { permissions: [...STAFF_ROLES.roles.permissions] }
			}
		]);
	});

	// re-levelled to 1, every staff person would outrank the whole platform company in its own tenant
	it('an existing role re-levelled since is put back at the staff level, its permissions untouched', async () => {
		const go = fakeGo();
		const role = kept(go, STAFF_ROLES.members, { hierarchy_level: 1 });
		expect(await ensureStaffRole(go.admin(), STAFF_ROLES.members, noSleep)).toBe(role.id);
		expect(go.writes).toEqual([
			{ method: 'PATCH', path: `/api/v1/roles/${role.id}`, body: { hierarchy_level: LEAST } }
		]);
		expect(role.hierarchy_level).toBe(LEAST);
	});

	// Go lets only the Owner and Administrator tier hold an admin-tier permission (company_settings.tax.manage):
	// at the staff level the permission set is refused 403 admin_tier_required
	it('a role holding an admin-tier permission is made at the Administrator level, and put back there', async () => {
		const go = fakeGo();
		await ensureStaffRole(go.admin(), STAFF_ROLES['gst-rates'], noSleep);
		expect(go.writes[0]).toEqual({
			method: 'POST',
			path: '/api/v1/roles',
			body: { name: STAFF_ROLES['gst-rates'].name, hierarchy_level: 10 }
		});

		const again = fakeGo();
		const role = kept(again, STAFF_ROLES['gst-rates']);
		await ensureStaffRole(again.admin(), STAFF_ROLES['gst-rates'], noSleep);
		expect(again.writes).toEqual([
			{ method: 'PATCH', path: `/api/v1/roles/${role.id}`, body: { hierarchy_level: 10 } }
		]);
	});

	it('a role of that name flagged super-admin is refused, never adopted or changed', async () => {
		const go = fakeGo();
		kept(go, STAFF_ROLES.members, { is_super_admin: true });
		await expect(ensureStaffRole(go.admin(), STAFF_ROLES.members, noSleep)).rejects.toThrow(
			/live-staff-members.*super-admin/
		);
		expect(go.writes).toEqual([]);
	});

	it('an inactive role of the same name is left inactive: a new one is made', async () => {
		const go = fakeGo();
		const retired = kept(go, STAFF_ROLES.ownership, { is_active: false });
		const id = await ensureStaffRole(go.admin(), STAFF_ROLES.ownership, noSleep);
		expect(id).not.toBe(retired.id);
		expect(retired.is_active).toBe(false);
	});
});

describe("the global teardown switches off the run's people", () => {
	it('every one, then signs the Super Admin out; one that fails is reported and the rest still go', async () => {
		const go = fakeGo();
		const roster = await enrolRoster(go.connect, go.admin(), RUN, () => undefined, noSleep);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const first = Object.values(roster)[0]!;
		go.failing.add(`POST /api/v1/users/${first.membershipId}/switch-offs`);

		await retireRoster(go.connect, ADMIN, roster, noSleep);

		for (const person of Object.values(roster).slice(1)) {
			expect(go.member(person.email)!.status).toBe('inactive');
			expect(go.member(person.email)!.switchedOffFor).toBe('live suite: end of run');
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

	it('a created user answer without membership_id is refused: Go names it that, nothing else', async () => {
		const posted: string[] = [];
		const admin: Api = (method, path) => {
			posted.push(`${method} ${path}`);
			return Promise.resolve({ status: 201, body: { id: 'u-1' } });
		};
		const unused: Connect = () => admin;
		await expect(enrolStaff(unused, admin, 'k', 'role-1', noSleep)).rejects.toThrow(
			/membership_id/
		);
		expect(posted).toEqual(['POST /api/v1/users']);
	});

	it('a switch-off route Go no longer has fails the teardown loudly, never a silent warning', async () => {
		const go = fakeGo();
		const roster = await enrolRoster(go.connect, go.admin(), RUN, () => undefined, noSleep);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		go.gone.add('POST /api/v1/users/:id/switch-offs');

		await expect(retireRoster(go.connect, ADMIN, roster, noSleep)).rejects.toThrow(
			/switch-offs answered 404.*route is gone/
		);
		expect(warn).toHaveBeenCalled();
		// the Super Admin's session still ends
		expect(go.calls.at(-1)).toBe('POST /api/v1/auth/logout');
	});

	it('a member Go does not know (404 user_not_found) is a warning, not a moved route', async () => {
		const go = fakeGo();
		const roster = await enrolRoster(go.connect, go.admin(), RUN, () => undefined, noSleep);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		go.absent.add('POST /api/v1/users/:id/switch-offs');
		await expect(retireRoster(go.connect, ADMIN, roster, noSleep)).resolves.toBeUndefined();
		expect(warn).toHaveBeenCalledTimes(Object.keys(roster).length);
	});

	it('a switch-off route Go no longer has fails the setup sweep loudly', async () => {
		const go = fakeGo();
		vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		go.members.push(left('live-20261128090000', 'staff-auth'));
		go.gone.add('POST /api/v1/users/:id/switch-offs');
		await expect(
			enrolRoster(go.connect, go.admin(), RUN, () => undefined, noSleep)
		).rejects.toThrow(/route is gone/);
	});
});

describe('where Go requires a second factor', () => {
	it('signInToGo enrols on mfa_enrolment_required, then types the code it enrolled', async () => {
		const go = fakeGo('required');
		const first = await signInToGo(go.connect, ADMIN.email, ADMIN.password, factor);
		expect(go.calls).toEqual([
			'POST /api/v1/auth/login',
			'POST /api/v1/auth/login/mfa/enrolment',
			'POST /api/v1/auth/login/mfa/enrolment/confirmation',
			'POST /api/v1/auth/step-up'
		]);
		expect(mfaSecretFor(ADMIN.email)).toBe(SECRET);
		expect(first.refresh).toContain(ADMIN.email);

		go.calls.length = 0;
		await signInToGo(go.connect, ADMIN.email, ADMIN.password, factor);
		expect(go.calls).toEqual([
			'POST /api/v1/auth/login',
			'POST /api/v1/auth/login/mfa',
			'POST /api/v1/auth/step-up'
		]);
	});

	it('a person this run did not enrol is named, never a secret', async () => {
		const go = fakeGo('required');
		go.member(ADMIN.email)!.enrolled = true;
		await expect(signInToGo(go.connect, ADMIN.email, ADMIN.password, factor)).rejects.toThrow(
			/root@leadkart\.local has a second factor this run did not enrol/
		);
	});

	it('a code step already used is typed again once, with the next', async () => {
		const go = fakeGo('required');
		const totp = vi.fn(() => Promise.resolve(CODE)).mockResolvedValueOnce('000000');
		await signInToGo(go.connect, ADMIN.email, ADMIN.password, { ...noSleep, totp });
		expect(
			go.calls.filter((c) => c === 'POST /api/v1/auth/login/mfa/enrolment/confirmation')
		).toHaveLength(2);
	});

	it('a scoped call after signInToGo carries a stepped-up token', async () => {
		const go = fakeGo('required');
		const session = await signInToGo(go.connect, ADMIN.email, ADMIN.password, factor);
		expect(go.stepped.has(session.access)).toBe(true);
		expect((await go.connect(session.access)('GET', '/api/v1/roles')).status).toBe(200);
	});

	it('signInToGo and enrolRoster step up right after sign-in; a forced password change does not', async () => {
		const go = fakeGo('required');
		const admin = await signInToGo(go.connect, ADMIN.email, ADMIN.password, factor);
		go.calls.length = 0;
		const roster = await enrolRoster(
			go.connect,
			go.connect(admin.access),
			RUN,
			() => undefined,
			factor
		);
		for (const person of Object.values(roster)) expect(mfaSecretFor(person.email)).toBe(SECRET);
		expect(go.calls).not.toContain('POST /api/v1/auth/step-up');
		const person = Object.values(roster)[0]!;
		const later = await signInToGo(go.connect, person.email, person.password, factor);
		expect(go.stepped.has(later.access)).toBe(true);
	});
});
