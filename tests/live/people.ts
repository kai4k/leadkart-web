/**
 * Who signs each live spec file in. Go limits every signed-in member (10 requests a second, burst 60): with the whole
 * suite as one person the run brushed that limit by itself. So each spec file is its own LeadKart staff person, with
 * its own allowance and the least privilege its file needs: a member of LeadKart's platform company holding one real
 * platform role (never the super-admin role). The global setup enrols them through Go's public API for this run, and
 * the teardown deactivates them (people are never deleted, owner rule: active / inactive only). A run that crashed
 * leaves its people active; the next run's setup deactivates them first.
 *
 * Pure (no Playwright import): unit-tested in tests/unit/live/people.test.ts. Passwords are made here, held only in
 * the environment the workers inherit (`LK_LIVE_STAFF`), and never written to a file or a log.
 */
import { randomBytes } from 'node:crypto';
import { answered, asRecord, retryOptions, type Api, type RetryOptions } from './api.ts';
import { cleanup, liveEmail } from './diagnostics.ts';
import { specKey } from './state.ts';

/** A platform role the suite gives its people: the permissions one or more spec files need, and nothing else. */
export interface StaffRole {
	/** Fixed across runs (see `ensureStaffRole`). */
	name: string;
	permissions: readonly string[];
}

/**
 * The roles, by what they let a file do. The platform names are Go's (`internal/identity/domain/permission`); an
 * operator holding `platform.users.manage` or `platform.roles.manage` is exempt from a company's ranks (Go's authority
 * policy, `operatorExempt`), which is how LeadKart staff add and deactivate a company's members and roles.
 */
export const STAFF_ROLES = {
	/** Enter a company (the reason dialog), add a member, deactivate it; read the roles the member pane names. */
	members: {
		name: 'live-staff-members',
		permissions: ['platform.tenants.view', 'platform.users.manage', 'platform.roles.view']
	},
	/** The same, and create, edit, assign, revoke and deactivate a company's roles. */
	roles: {
		name: 'live-staff-roles',
		permissions: ['platform.tenants.view', 'platform.users.manage', 'platform.roles.manage']
	},
	/**
	 * The same, and assign a role that carries `tenant.admin` (the company's Administrator): an operator under the
	 * exemption confers or removes it only with `platform.tenants.ownership` (Go: `mayChangeOwnershipIn`).
	 */
	ownership: {
		name: 'live-staff-ownership',
		permissions: [
			'platform.tenants.view',
			'platform.users.manage',
			'platform.roles.manage',
			'platform.tenants.ownership'
		]
	},
	/** Read and save the person's own company (LeadKart's platform company) settings: nothing across companies. */
	'company-settings': {
		name: 'live-staff-company-settings',
		permissions: ['identity.tenants.view', 'identity.tenants.update']
	}
} as const satisfies Record<string, StaffRole>;

export type Profile = keyof typeof STAFF_ROLES;

/** The level of the suite's roles in the platform company: the most junior a role can be (the people rank nobody). */
const STAFF_LEVEL = 50;

/**
 * Each spec file's person: a profile above, or the bootstrap Super Admin where the file checks what only a super user
 * sees.
 *   - apps: the file is the Super Admin's dock, every app of the catalogue opened clean with the h1 the Super Admin
 *     reads. A staff role holding every app's permission would be the super user under another name, and the file
 *     would test that person instead.
 *   - scope: inside a company the Super Admin's dock is Home, Leads, Orders, Stock and Companies. Go refuses a company's
 *     CRM, orders and stock reads to a non-super operator (capabilities.ts `isBlockedInTenantContext`), so a staff
 *     person's dock there is Home and Companies: the file's dock check passes only for a super user.
 * Both files run alone, minutes apart, so the Super Admin's allowance is refilled between them.
 */
export const FILE_PERSON: Readonly<Record<string, Profile | 'superadmin'>> = {
	apps: 'superadmin',
	auth: 'members',
	permissions: 'roles',
	roles: 'ownership',
	scope: 'superadmin',
	'tenant-settings': 'company-settings'
};

/** A person the setup enrolled: the password is the one THEY chose at their first sign-in (the setup made it). */
export interface StaffPerson {
	email: string;
	password: string;
	membershipId: string;
}

/** The run's people, by spec file (`specKey`). */
export type StaffRoster = Record<string, StaffPerson>;

/** Where the setup leaves the roster for the workers and the teardown (the environment only, never a file). */
export const STAFF_ENV = 'LK_LIVE_STAFF';

/** The bootstrap Super Admin. Never locked, deactivated or given another password by this suite. */
export function liveCredentials(): { email: string; password: string } {
	const email = process.env.LK_LIVE_EMAIL;
	const password = process.env.LK_LIVE_PASSWORD;
	if (!email || !password) throw new Error('LK_LIVE_EMAIL and LK_LIVE_PASSWORD must be set.');
	return { email, password };
}

/** The roster the global setup left (empty when it left none). */
export function readRoster(env: NodeJS.ProcessEnv = process.env): StaffRoster {
	const raw = env[STAFF_ENV];
	return raw ? (JSON.parse(raw) as StaffRoster) : {};
}

/** Who signs the spec file at `specFile` in: its staff person, or the Super Admin (`FILE_PERSON`). */
export function fileCredentials(
	specFile: string,
	env: NodeJS.ProcessEnv = process.env
): { email: string; password: string } {
	const key = specKey(specFile);
	const who = FILE_PERSON[key];
	if (who === undefined)
		throw new Error(`${key}: no person in FILE_PERSON (tests/live/people.ts) for this spec file`);
	if (who === 'superadmin') return liveCredentials();
	const person = readRoster(env)[key];
	if (!person)
		throw new Error(`${key}: the global setup enrolled no staff person (${STAFF_ENV} has none)`);
	return { email: person.email, password: person.password };
}

/**
 * A password for one person of one run: random (192 bits), with an upper- and lower-case letter, a digit and a symbol
 * whatever the random part is, so any password policy a company may set (length 8 to 128) accepts it.
 */
export function newPassword(): string {
	return `Lk!9-${randomBytes(24).toString('base64url')}`;
}

/** The email of the run's person for a spec file: `live-<run>-staff-<file>@leadkart.local`. */
export const staffEmail = (key: string): string => liveEmail(`staff-${key}`);

/** A staff person's email of ANY run: what the leftover sweep looks for (`live-<yyyymmddHHMMss>-staff-...`). */
const ANY_RUN_STAFF = /^live-\d{14}-staff-[a-z0-9-]+@leadkart\.local$/;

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

const deactivate = (api: Api, membershipId: string, reason: string, opts: Required<RetryOptions>) =>
	answered(api, 'POST', `/api/v1/users/${membershipId}/deactivate`, { reason }, opts);

/**
 * Deactivate every ACTIVE staff person an earlier run left (a crash, a teardown that did not run): members of the
 * caller's company (the platform company) whose email is a suite staff email of another run. Returns their emails.
 */
export async function deactivateLeftovers(
	api: Api,
	runId: string,
	options: RetryOptions = {}
): Promise<string[]> {
	const opts = retryOptions(options);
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
			if (ANY_RUN_STAFF.test(email) && !email.startsWith(`${runId}-`)) left.push({ id, email });
		}
		cursor =
			page.has_more === true && typeof page.next_cursor === 'string' ? page.next_cursor : undefined;
	} while (cursor);
	for (const person of left) {
		await deactivate(api, person.id, 'live suite: left active by an earlier run', opts);
	}
	return left.map((p) => p.email);
}

const sameSet = (a: readonly string[], b: readonly string[]) =>
	a.length === b.length && [...a].sort().join() === [...b].sort().join();

/**
 * The id of the active platform role `role` names, with exactly its permissions. Roles are never deleted and a role
 * anyone holds (active or not) is never deactivated, so the suite keeps ONE role per profile across runs instead of
 * leaving a role per run behind: created when missing, its permission set put back when it differs (after the
 * leftover sweep, so nobody active holds it while it changes).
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
	let id = typeof found?.id === 'string' ? found.id : undefined;
	const held = Array.isArray(found?.permissions) ? (found.permissions as string[]) : [];
	if (id === undefined) {
		const created = await answered(
			api,
			'POST',
			'/api/v1/roles',
			{ name: role.name, hierarchy_level: STAFF_LEVEL },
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
 * The global setup's work, signed in as the Super Admin: the earlier runs' leftovers deactivated, one role per profile
 * a spec file uses, then one person per such spec file. `onEnrolled` hears the roster after every person (the setup
 * keeps it in the environment as it grows, so a setup that fails part-way still leaves the teardown who to deactivate).
 */
export async function enrolRoster(
	connect: Connect,
	admin: Api,
	runId: string,
	onEnrolled: (roster: StaffRoster) => void,
	options: RetryOptions = {}
): Promise<StaffRoster> {
	await deactivateLeftovers(admin, runId, options);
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
 * The teardown's work: the Super Admin signs in at Go, deactivates every person of the run's roster (one that fails is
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
			await cleanup(`the ${key} staff person ${person.email}`, () =>
				deactivate(admin, person.membershipId, 'live suite: end of run', opts)
			);
		}
	} finally {
		await signOutOfGo(connect, session, options);
	}
}
