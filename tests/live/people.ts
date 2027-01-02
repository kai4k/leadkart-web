/**
 * Who signs each live spec file in. Go limits every signed-in member (50 requests a second, burst 200; ADR 0079
 * owner decision 5): one person running the whole suite would still share one allowance. So each spec file is its own LeadKart staff person, with
 * its own allowance and the least privilege its file needs: a member of LeadKart's platform company holding one real
 * platform role (never the super-admin role). The global setup enrols them through Go's public API for this run, and
 * the teardown switches them off (enrolment.ts; people are never deleted, owner rule: active / inactive only).
 *
 * Pure (no Playwright import, no I/O): who, the roster and the credentials, unit-tested in tests/unit/live/people.test.ts.
 * Passwords are made here and held in the environment the workers inherit (`LK_LIVE_STAFF`), never in a file the
 * suite writes or a line it logs. A spec file's session is minted outside Playwright (mint.ts), so no file person's
 * password is typed into a traced page, with one exception: auth.live.spec.ts tests the sign-in form itself, as its
 * staff person, so a failed trace of that file keeps that person's per-run password (switched off at teardown). The
 * Super Admin's password is never typed into a page.
 */
import { randomBytes } from 'node:crypto';
import { liveEmail } from './diagnostics.ts';
import { specKey } from './live-session-paths.ts';

/** A platform role the suite gives its people: the permissions one or more spec files need, and nothing else. */
export interface StaffRole {
	/** Fixed across runs (see `ensureStaffRole`, enrolment.ts). */
	name: string;
	permissions: readonly string[];
	/**
	 * The role's level when it must not be the staff level (`STAFF_LEVEL`, enrolment.ts): Go lets only the Owner and
	 * Administrator tier (level 10 and above it) hold an admin-tier permission (`authority.AdminTierOnlyPermissions`).
	 */
	level?: number;
}

/** Go's Administrator level (`role.HierarchyLevelAdmin`): the lowest that may hold an admin-tier permission. */
const ADMIN_LEVEL = 10;

/**
 * The roles, by what they let a file do. The platform names are Go's (`internal/common/permission`); an
 * operator holding `platform.users.manage` or `platform.roles.manage` is exempt from a company's ranks (Go's authority
 * policy, `operatorExempt`), which is how LeadKart staff add and switch off a company's members and roles.
 */
export const STAFF_ROLES = {
	/** Enter a company (the reason dialog), add a member, switch it off; read the roles the member pane names. */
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
	},
	/**
	 * Read the person's own company's GST rates and switch one off and on again (Go: `company_settings.tax.manage`, an
	 * admin-tier permission: the role sits at the Administrator level).
	 */
	'gst-rates': {
		name: 'live-staff-gst-rates',
		permissions: ['identity.tenants.view', 'company_settings.read', 'company_settings.tax.manage'],
		level: ADMIN_LEVEL
	},
	/**
	 * Find a company and impersonate it (Go: `platform.impersonation.manage` opens, lists and ends a session; the
	 * Companies list is `platform.tenants.view`). LeadKart staff import a workbook only inside an impersonation session
	 * (Go BFF_API_CHANGES 5q Task 5: the workbook import permissions have no platform equivalents).
	 */
	impersonation: {
		name: 'live-staff-impersonation',
		permissions: ['platform.tenants.view', 'platform.impersonation.manage']
	},
	/**
	 * Run the lead marketplace: the supply desk and the catalogue, a company's free allowance, and, inside a company, its
	 * buyer's role and membership. Nothing of the company's own: the buying is a member's.
	 */
	marketplace: {
		name: 'live-staff-marketplace',
		permissions: [
			'platform.tenants.view',
			'platform.users.manage',
			'platform.roles.manage',
			'platform.unverified_contacts.manage',
			'platform.marketplace_catalogue.manage',
			'platform.lead_entitlements.manage'
		]
	}
} as const satisfies Record<string, StaffRole>;

export type Profile = keyof typeof STAFF_ROLES;

/**
 * Each spec file's person: a profile above, or the bootstrap Super Admin where the file checks what only a super user
 * sees.
 *   - apps: the file is the Super Admin's dock, every app of the catalogue opened clean with the h1 the Super Admin
 *     reads. A staff role holding every app's permission would be the super user under another name, and the file
 *     would test that person instead.
 *   - scope: inside a company the Super Admin's dock is Home, Leads, Orders, Payments, Stock and Companies. Go refuses a
 *     company's CRM, orders and stock reads to a non-super operator (capabilities.ts `isBlockedInTenantContext`), so a staff
 *     person's dock there is Home and Companies: the file's dock check passes only for a super user.
 * Both files run alone, minutes apart, so the Super Admin's allowance is refilled between them.
 */
export const FILE_PERSON: Readonly<Record<string, Profile | 'superadmin'>> = {
	apps: 'superadmin',
	auth: 'members',
	permissions: 'roles',
	roles: 'ownership',
	scope: 'superadmin',
	impersonation: 'impersonation',
	'tenant-settings': 'company-settings',
	'gst-rates': 'gst-rates',
	'account-states': 'ownership',
	'multi-company': 'members',
	// the import files make the company's Administrator (assigning it needs ownership) and import as that person
	imports: 'ownership',
	inbox: 'ownership',
	completeness: 'ownership',
	'import-impersonation': 'impersonation',
	// dispatches an order of the company as the company (an impersonation session)
	dispatch: 'impersonation',
	// makes stock and a consignment note as the company (an impersonation session), then lists and bulk-changes them
	'stock-lists': 'impersonation',
	// books goods in and a return of the company as the company (an impersonation session)
	purchase: 'impersonation',
	// records receipts, refunds, credit and cancels of the company as the company (an impersonation session)
	credit: 'impersonation',
	// makes a lead and its reminder as the company (an impersonation session), then reschedules and finishes it
	'follow-ups': 'impersonation',
	// impersonates a company of its own, made by global setup, so the lead list holds only its leads
	'lead-list-filters': 'impersonation',
	// imports the company's leads workbook as the company's Administrator (assigning it needs ownership)
	'leads-import': 'ownership',
	// sets the company's advance rule, then orders as the company (an impersonation session)
	'sales-rules': 'impersonation',
	// makes a lead as the company (an impersonation session), then finds it in the command palette
	'record-search': 'impersonation',
	// adds, verifies and lists the run's contacts, and opens the marketplace to a buyer of Acme Pharma
	marketplace: 'marketplace'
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
