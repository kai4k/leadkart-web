import type { Page } from '@playwright/test';
import { expect, test } from '../../e2e/helpers/servers';
import { signInForVisual } from '../fixtures/auth';
import { SNAPSHOT_OPTIONS, setPreferencesCookie, stabilise } from '../fixtures/stability';
import { PREFERENCE_VALUES, type Preferences } from '../../../src/lib/features/preferences/schema';
import { fakeUserDto } from '../../e2e/helpers/fake-jwt';
import { memberReads, NO_LEAVER_REPORTS } from '../../e2e/helpers/member-reads';
import { homeSummary } from '../../support/home-fixtures';
import { pageSettled } from '../../e2e/helpers/page-settled-waits';

/**
 * Visual regression: the pairwise preference matrix (plan Task 30, spec section 8).
 *
 * Every route's light and dark shots live in the route specs. Here the Look and feel axes are covered
 * pairwise, not as a cross product: one shot per non-default value of an axis, on the anchor routes
 * (`/home`, `/settings/users`, and `/settings/users` with a member open beside the list: a member is page
 * state, never a path of its own).
 *
 *   structural axes (dock, hide the dock, density, mode auto)  : all 3 anchors
 *   palette, transparency (reduced, off)                       : /home only
 *   forced colours and reduced transparency (media emulation)  : /home only
 *
 * The preference cookie makes the SERVER write the axes onto <html>, as for a returning visitor. Desktop
 * only (1280x800): the viewport axis is covered by the route specs.
 */

const MEMBER = fakeUserDto({
	first_name: 'Alice',
	last_name: 'Anderson',
	email: 'alice@acme.test',
	designation: 'Sales Lead'
});
const ADMIN = {
	tier: 'tenant-admin' as const,
	permissions: ['tenant.admin', 'identity.users.view', 'identity.roles.view']
};

interface Anchor {
	name: string;
	path: string;
	mocks: Parameters<typeof signInForVisual>[1]['mocks'];
	/** Steps after the page has loaded (open the record beside the list). */
	open?: (page: Page) => Promise<void>;
}
const USERS = { method: 'GET', path: '/api/v1/users', status: 200 } as const;
const ROLES = {
	method: 'GET',
	path: '/api/v1/roles',
	status: 200,
	body: { roles: [], has_more: false }
} as const;

const HOME: Anchor = {
	name: 'home',
	path: '/home',
	mocks: [{ method: 'GET', path: '/api/v1/home/summary', status: 200, body: homeSummary('owner') }]
};
const USERS_LIST: Anchor = {
	name: 'users',
	path: '/settings/users',
	mocks: [{ ...USERS, body: { users: [MEMBER], has_more: false } }, NO_LEAVER_REPORTS, ROLES]
};
const USER_DETAIL: Anchor = {
	name: 'user-detail',
	path: '/settings/users',
	open: async (page) => {
		// the member's row, by name (the list pane's header holds buttons of its own: Add member, Filters)
		await page
			.getByTestId('team-list')
			.getByRole('button', { name: /Alice Anderson/ })
			.click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
		await pageSettled(page);
	},
	mocks: [
		{ method: 'GET', path: `/api/v1/users/${MEMBER.membership_id}`, status: 200, body: MEMBER },
		// what an open member reads beside its detail (the Profile tab), so the shot shows it loaded
		...memberReads(MEMBER.membership_id),
		{ ...USERS, body: { users: [MEMBER], has_more: false } },
		NO_LEAVER_REPORTS,
		ROLES
	]
};
const ANCHORS = [HOME, USERS_LIST, USER_DETAIL];

async function shoot(
	page: Page,
	anchor: Anchor,
	prefs: Partial<Preferences>,
	name: string,
	before?: () => Promise<void>
) {
	await signInForVisual(page, { ...ADMIN, mocks: anchor.mocks });
	await setPreferencesCookie(page, prefs);
	if (before) await before();
	await page.goto(anchor.path);
	await pageSettled(page);
	await anchor.open?.(page);
	await stabilise(page);
	await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true, ...SNAPSHOT_OPTIONS });
}

/** Every non-default value of an axis. */
const others = <K extends keyof Preferences>(key: K, skip: string[] = []) =>
	PREFERENCE_VALUES[key].filter((v, i) => i > 0 && !skip.includes(v)) as Preferences[K][];

test.describe('@visual matrix: structural axes on the anchor routes', () => {
	test.use({ viewport: { width: 1280, height: 800 } });

	// the shell's structure is the dock now: where it sits, whether it hides, how tight the rows are
	const STRUCTURAL = ['dock', 'autoHideDock', 'density'] as const;

	for (const anchor of ANCHORS) {
		for (const axis of STRUCTURAL) {
			for (const value of others(axis)) {
				test(`${anchor.name}: ${axis} ${value}`, async ({ page }) => {
					await shoot(page, anchor, { [axis]: value }, `${anchor.name}-${axis}-${value}`);
				});
			}
		}
		test(`${anchor.name}: mode auto (the system is dark)`, async ({ page }) => {
			await shoot(page, anchor, { mode: 'auto' }, `${anchor.name}-mode-auto`, () =>
				page.emulateMedia({ colorScheme: 'dark' })
			);
		});
	}
});

test.describe('@visual matrix: colour axes on /home', () => {
	test.use({ viewport: { width: 1280, height: 800 } });

	for (const value of others('palette')) {
		test(`palette ${value}`, async ({ page }) => {
			await shoot(page, HOME, { palette: value }, `home-palette-${value}`);
		});
	}
	for (const value of others('transparency')) {
		test(`transparency ${value}`, async ({ page }) => {
			await shoot(page, HOME, { transparency: value }, `home-transparency-${value}`);
		});
	}
});

test.describe('@visual matrix: media emulation on /home', () => {
	test.use({ viewport: { width: 1280, height: 800 } });

	test('forced colours', async ({ page }) => {
		await shoot(page, HOME, {}, 'home-forced-colors', () =>
			page.emulateMedia({ forcedColors: 'active' })
		);
	});

	test('reduced transparency', async ({ page }) => {
		await shoot(page, HOME, {}, 'home-reduced-transparency', async () => {
			const cdp = await page.context().newCDPSession(page);
			await cdp.send('Emulation.setEmulatedMedia', {
				features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }]
			});
		});
	});
});
