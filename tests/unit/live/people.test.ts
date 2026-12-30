import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	FILE_PERSON,
	STAFF_ENV,
	STAFF_ROLES,
	fileCredentials,
	newPassword,
	type StaffRoster
} from '../../live/people.ts';
import { liveSpecFiles, specKey } from '../../live/live-session-paths.ts';

/**
 * The live suite's people: each spec file signs in as its own LeadKart staff person (its own allowance under Go's
 * per-member rate limit), holding the least privilege its file needs. Who they are, the roster and the credentials;
 * the writes at Go that enrol and retire them are tests/unit/live/enrolment.test.ts.
 */

const RUN = 'live-20261129101500';
const ADMIN = { email: 'root@leadkart.local', password: 'Root-Password-1!' };

let savedEnv: NodeJS.ProcessEnv;
beforeEach(() => {
	savedEnv = { ...process.env };
	process.env.LK_LIVE_RUN_ID = RUN;
	process.env.LK_LIVE_EMAIL = ADMIN.email;
	process.env.LK_LIVE_PASSWORD = ADMIN.password;
});
afterEach(() => {
	process.env = savedEnv;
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
