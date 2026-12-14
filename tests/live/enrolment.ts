/**
 * The live suite's writes at Go for its people (people.ts says who they are): the global setup signs the Super Admin
 * in at Go, switches off what an earlier run left active, keeps one least-privilege platform role per profile, and
 * enrols one staff person per spec file; the teardown switches off the run's people. Never deleted (owner rule).
 *
 * No Playwright import: plain HTTP through `Api` (api.ts), unit-tested in tests/unit/live/enrolment.test.ts against a
 * model of Go. A refusal names the call and the status, never a body or a password (`answered`).
 */
import { answered, asRecord, retryOptions, type Api, type RetryOptions } from './api.ts';
import { cleanup } from './diagnostics.ts';
import {
	FILE_PERSON,
	STAFF_ROLES,
	newPassword,
	staffEmail,
	type Profile,
	type StaffPerson,
	type StaffRole,
	type StaffRoster
} from './people.ts';

/**
 * The level of the suite's roles in the platform company. Go's levels run 1 (the most authority) to 99
 * (`CreateRoleRequest`): 99 is the least there is, so the suite's people rank nobody in LeadKart's own company, where
 * the operator exemption does not apply and they "follow rank". No spec file needs a rank there.
 */
const STAFF_LEVEL = 99;

/** A staff person's email of ANY run, with the run's stamp: what the leftover sweep looks for. */
const ANY_RUN_STAFF =
	/^live-(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})-staff-[a-z0-9-]+@leadkart\.local$/;

/**
 * How old another run must be before its people count as left behind. A younger run may still be going (another
 * machine on the same Go, or a re-run while one runs): switching off its people would fail it mid-run. A run takes
 * minutes; two hours is far past any.
 */
const LEFTOVER_AGE_MS = 2 * 3_600_000;

/** The setup's options: the retry rule, and the clock the leftover sweep reads (a unit test sets it). */
export type SetupOptions = RetryOptions & { now?: () => number };

/** When the run of a suite staff email started (its `yyyymmddHHMMss` stamp, UTC), or null for any other email. */
function runStartedAt(email: string): number | null {
	const m = ANY_RUN_STAFF.exec(email);
	if (!m) return null;
	const [y = 0, mo = 1, d = 1, h = 0, mi = 0, s = 0] = m.slice(1).map(Number);
	return Date.UTC(y, mo - 1, d, h, mi, s);
}

/** A session at Go: the tokens of one sign-in. */
export interface GoSession {
	access: string;
	refresh: string;
	mustChangePassword: boolean;
}

/** `connect(token)` is Go's API as that token's person; `connect()` is anonymous (the sign-in). */
export type Connect = (token?: string) => Api;

/** Sign in at Go (`POST /auth/login`). */
export async function signInToGo(
	connect: Connect,
	email: string,
	password: string,
	options: RetryOptions = {}
): Promise<GoSession> {
	const answer = await answered(
		connect(),
		'POST',
		'/api/v1/auth/login',
		{ email, password, device_label: 'live suite setup' },
		retryOptions(options)
	);
	const body = asRecord(answer.body);
	if (typeof body.access_token !== 'string' || typeof body.refresh_token !== 'string')
		throw new Error('POST /api/v1/auth/login answered no tokens');
	return {
		access: body.access_token,
		refresh: body.refresh_token,
		mustChangePassword: body.must_change_password === true
	};
}

/** End a session at Go (`POST /auth/logout`, idempotent). */
export async function signOutOfGo(
	connect: Connect,
	session: GoSession,
	options: RetryOptions = {}
): Promise<void> {
	await answered(
		connect(),
		'POST',
		'/api/v1/auth/logout',
		{ refresh_token: session.refresh, reason: 'live suite' },
		retryOptions(options)
	);
}

/** A switch-off call Go does not know (404 without the `user_not_found` code) or allow (405): the contract moved, which cleanup must not hide. */
class SwitchOffRouteError extends Error {}

/**
 * Switch a staff person off (`POST /v1/users/{id}/switch-offs`, ADR 0079): reversible, no hand-over, the natural end of
 * a run. Never `/departures` (that marks them as left and hands their work over).
 */
const switchOff = async (
	api: Api,
	membershipId: string,
	reason: string,
	opts: Required<RetryOptions>
) => {
	try {
		return await answered(
			api,
			'POST',
			`/api/v1/users/${membershipId}/switch-offs`,
			{ reason },
			opts
		);
	} catch (err) {
		// duck-typed: an `Error` from another realm (jsdom) is not `instanceof Error`
		const message = String((err as { message?: unknown } | undefined)?.message ?? err);
		if (/answered (405|404(?! user_not_found))/.test(message))
			throw new SwitchOffRouteError(
				`${message}: the switch-off route is gone, update the live suite`
			);
		throw err;
	}
};

/** `cleanup` (a refusal is reported, the rest still go), except a moved route, which fails the run. */
async function retire(what: string, step: () => Promise<unknown>): Promise<void> {
	let moved: SwitchOffRouteError | undefined;
	await cleanup(what, async () => {
		try {
			await step();
		} catch (err) {
			if (err instanceof SwitchOffRouteError) moved = err;
			throw err;
		}
	});
	if (moved) throw moved;
}

/**
 * Switch off every ACTIVE staff person an earlier run left (a crash, a teardown that did not run): members of the
 * caller's company (the platform company) whose email is a suite staff email of another run at least
 * `LEFTOVER_AGE_MS` old. One Go refuses is reported and the rest still go (`cleanup`): a leftover must never block
 * every later run's setup. Returns the emails it tried.
 */
export async function switchOffLeftovers(
	api: Api,
	runId: string,
	options: SetupOptions = {}
): Promise<string[]> {
	const opts = retryOptions(options);
	const now = (options.now ?? Date.now)();
	const isLeftover = (email: string): boolean => {
		const startedAt = runStartedAt(email);
		return (
			startedAt !== null && !email.startsWith(`${runId}-`) && now - startedAt >= LEFTOVER_AGE_MS
		);
	};
	const left: Array<{ id: string; email: string }> = [];
	let cursor: string | undefined;
	do {
		const query = `status=active&q=live-&page_size=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
		const page = asRecord(
			(await answered(api, 'GET', `/api/v1/users?${query}`, undefined, opts)).body
		);
		for (const user of Array.isArray(page.users) ? page.users : []) {
			const { membership_id: id, email, status } = asRecord(user);
			if (typeof id !== 'string' || typeof email !== 'string' || status !== 'active') continue;
			if (isLeftover(email)) left.push({ id, email });
		}
		cursor =
			page.has_more === true && typeof page.next_cursor === 'string' ? page.next_cursor : undefined;
	} while (cursor);
	for (const person of left) {
		await retire(`the leftover staff person ${person.email}`, () =>
			switchOff(api, person.id, 'live suite: left active by an earlier run', opts)
		);
	}
	return left.map((p) => p.email);
}

const sameSet = (a: readonly string[], b: readonly string[]) =>
	a.length === b.length && [...a].sort().join() === [...b].sort().join();

/**
 * The id of the active platform role `role` names, with exactly its permissions at its level (`STAFF_LEVEL` unless it names one). Roles are never
 * deleted and a role anyone holds (active or not) is never deactivated, so the suite keeps ONE role per profile across
 * runs instead of leaving a role per run behind: created when missing, its level and its permission set put back when
 * they differ (after the leftover sweep, so nobody of a finished run holds it actively while it changes; a run still
 * going holds the same definition). A role of that name flagged super-admin is refused: adopting it would make every
 * staff person a super user, and the suite never changes that flag.
 */
export async function ensureStaffRole(
	api: Api,
	role: StaffRole,
	options: RetryOptions = {}
): Promise<string> {
	const opts = retryOptions(options);
	const roles = asRecord((await answered(api, 'GET', '/api/v1/roles', undefined, opts)).body).roles;
	const found = (Array.isArray(roles) ? roles : [])
		.map(asRecord)
		.find((r) => r.name === role.name && r.is_active !== false);
	if (found?.is_super_admin === true)
		throw new Error(
			`the platform role ${role.name} is flagged super-admin: the suite will not hand it to its staff people (rename or deactivate it)`
		);
	let id = typeof found?.id === 'string' ? found.id : undefined;
	const held = Array.isArray(found?.permissions) ? (found.permissions as string[]) : [];
	const level = role.level ?? STAFF_LEVEL;
	if (id !== undefined && found?.hierarchy_level !== level) {
		await answered(api, 'PATCH', `/api/v1/roles/${id}`, { hierarchy_level: level }, opts);
	}
	if (id === undefined) {
		const created = await answered(
			api,
			'POST',
			'/api/v1/roles',
			{ name: role.name, hierarchy_level: level },
			opts
		);
		id = asRecord(created.body).id as string | undefined;
		if (typeof id !== 'string')
			throw new Error(`POST /api/v1/roles answered no id for ${role.name}`);
	} else if (sameSet(held, role.permissions)) {
		return id;
	}
	await answered(
		api,
		'PUT',
		`/api/v1/roles/${id}/permissions`,
		{ permissions: [...role.permissions] },
		opts
	);
	return id;
}

/**
 * Enrol the run's person for one spec file: the Super Admin adds them to the platform company with a first password
 * and gives them the role; they then sign in once at Go and choose their own password (Go flags a password an admin
 * set; the change ends that session too), so the spec file's first sign-in through the app is an ordinary one.
 */
export async function enrolStaff(
	connect: Connect,
	admin: Api,
	key: string,
	roleId: string,
	options: RetryOptions = {}
): Promise<StaffPerson> {
	const opts = retryOptions(options);
	const email = staffEmail(key);
	const first = newPassword();
	const created = asRecord(
		(
			await answered(
				admin,
				'POST',
				'/api/v1/users',
				{ email, password: first, first_name: 'Live', last_name: `Staff ${key}` },
				opts
			)
		).body
	);
	const membershipId = created.membership_id ?? created.id;
	if (typeof membershipId !== 'string')
		throw new Error(`POST /api/v1/users answered no id for ${key}`);
	await answered(admin, 'POST', `/api/v1/users/${membershipId}/roles`, { role_id: roleId }, opts);
	const chosen = newPassword();
	const session = await signInToGo(connect, email, first, options);
	await answered(
		connect(session.access),
		'POST',
		'/api/v1/auth/change-password',
		{ current_password: first, new_password: chosen },
		opts
	);
	return { email, password: chosen, membershipId };
}

/**
 * The global setup's work, signed in as the Super Admin: the earlier runs' leftovers switched off, one role per profile
 * a spec file uses, then one person per such spec file. `onEnrolled` hears the roster after every person (the setup
 * keeps it in the environment as it grows, so a setup that fails part-way still leaves the teardown who to switch off).
 */
export async function enrolRoster(
	connect: Connect,
	admin: Api,
	runId: string,
	onEnrolled: (roster: StaffRoster) => void,
	options: SetupOptions = {}
): Promise<StaffRoster> {
	await switchOffLeftovers(admin, runId, options);
	const roleIds = new Map<Profile, string>();
	const roster: StaffRoster = {};
	for (const [key, who] of Object.entries(FILE_PERSON)) {
		if (who === 'superadmin') continue;
		let roleId = roleIds.get(who);
		if (roleId === undefined) {
			roleId = await ensureStaffRole(admin, STAFF_ROLES[who], options);
			roleIds.set(who, roleId);
		}
		roster[key] = await enrolStaff(connect, admin, key, roleId, options);
		onEnrolled({ ...roster });
	}
	return roster;
}

/**
 * The teardown's work: the Super Admin signs in at Go, switches off every person of the run's roster (one that fails is
 * reported and the rest still go), and signs out. Never throws for a person: the next run's setup sweeps what is left.
 */
export async function retireRoster(
	connect: Connect,
	credentials: { email: string; password: string },
	roster: StaffRoster,
	options: RetryOptions = {}
): Promise<void> {
	const people = Object.entries(roster);
	if (people.length === 0) return;
	const opts = retryOptions(options);
	const session = await signInToGo(connect, credentials.email, credentials.password, options);
	try {
		const admin = connect(session.access);
		for (const [key, person] of people) {
			await retire(`the ${key} staff person ${person.email}`, () =>
				switchOff(admin, person.membershipId, 'live suite: end of run', opts)
			);
		}
	} finally {
		await signOutOfGo(connect, session, options);
	}
}
