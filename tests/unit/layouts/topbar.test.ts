/**
 * The glass top bar: breadcrumb pill (Home > app > crumbs), search trough that opens the palette,
 * brand New (primary, tonal once the page has its own filled action; its menu lists only the creates
 * the caller may use), the bell slot and the user pill. Mounted on the contexts AppShell gives it.
 */
import { flushSync, mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMatchMedia } from '../helpers/match-media.ts';
import { openDialog, shown, until } from '../helpers/wait.ts';
import { caps, companies, OWNER, SALES_EXECUTIVE } from '../../support/go-personas.ts';
import type { Capabilities } from '#lib/features/auth/capabilities.ts';
import { createShellContext } from '#lib/layouts/shell-context.svelte.ts';

const pageUrl = vi.hoisted(() => ({ value: new URL('http://localhost/home') }));
vi.mock('$app/state', () => ({
	page: {
		data: {},
		state: {},
		get url() {
			return pageUrl.value;
		}
	}
}));
const nav = vi.hoisted(() => ({ after: undefined as undefined | (() => void) }));
vi.mock('$app/navigation', () => ({
	beforeNavigate: vi.fn(),
	afterNavigate: (cb: () => void) => {
		nav.after = cb;
	},
	goto: vi.fn(),
	invalidate: vi.fn()
}));
// the bell's badge reads through a query client this test does not mount: the count is the test's own
const unread = vi.hoisted(() => ({
	value: undefined as number | undefined,
	stale: false,
	fetching: false,
	refetch: vi.fn(),
	getEnabled: undefined as undefined | (() => boolean)
}));
vi.mock('#lib/features/notifications/index.ts', () => ({
	loadInbox: () => import('../stubs/Empty.svelte'),
	unreadCountQuery: (getEnabled: () => boolean) => {
		unread.getEnabled = getEnabled;
		return {
			get data() {
				return getEnabled() ? unread.value : undefined;
			},
			get isSuccess() {
				return getEnabled() && unread.value !== undefined;
			},
			get isStale() {
				return unread.stale;
			},
			get isFetching() {
				return unread.fetching;
			},
			refetch: unread.refetch
		};
	}
}));
// the inbox permissions the caller holds unless a test names the ones it lacks; no other permission is held
const denied = vi.hoisted(() => ({ names: new Set<string>() }));
const sessionState = vi.hoisted(() => ({
	capabilities: null as unknown,
	inTenantContext: false,
	isAuthenticated: true,
	principal: { email: 'asha.rao@acme.test' },
	canAny: () => false,
	can: (permission: string) =>
		permission.startsWith('notifications.') && !denied.names.has(permission),
	logout: vi.fn()
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: sessionState,
	...(await import('../stubs/step-up-stub.ts'))
}));
vi.mock('#lib/features/search/queries.ts', () => ({
	omniSearchQuery: () => ({ data: undefined, isPending: false })
}));
vi.mock('#lib/features/operator/index.ts', async () => ({
	EnterScopeDialog: (await import('../stubs/EnterScopeDialogStub.svelte')).default,
	createEnterScope: (await import('#lib/features/operator/scope/enter-scope.svelte.ts'))
		.createEnterScope
}));
vi.mock('#lib/features/operator/scope/queries.ts', () => import('../stubs/scope-queries-stub.ts'));

import TopbarHost from '../stubs/TopbarHost.svelte';

// New role is the one create the catalogue has today: only a holder of platform.roles.manage may use it
const CAN_CREATE_ROLE = caps(['platform.roles.manage']);

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

async function render(
	opts: { path?: string; caps?: Capabilities; shell?: ReturnType<typeof createShellContext> } = {}
) {
	pageUrl.value = new URL(`http://localhost${opts.path ?? '/home'}`);
	sessionState.capabilities = opts.caps ?? OWNER;
	const shell = opts.shell ?? createShellContext();
	component = mount(TopbarHost, { target, props: { shell } });
	flushSync();
	await tick();
	return shell;
}

beforeEach(() => {
	installMatchMedia(1280);
	Element.prototype.scrollIntoView = vi.fn();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
	vi.restoreAllMocks();
});

const newButton = () =>
	[...target.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'New')!;

describe('New', () => {
	it('is primary by default and tonal once the page carries its own primary action', async () => {
		const shell = await render({ caps: CAN_CREATE_ROLE });
		expect(newButton().classList.contains('bg-primary')).toBe(true);
		expect(newButton().classList.contains('bg-primary-tonal')).toBe(false);
		shell.setPrimaryAction(true);
		flushSync();
		expect(newButton().classList.contains('bg-primary-tonal')).toBe(true);
		expect(newButton().classList.contains('bg-primary')).toBe(false);
	});

	it('is hidden when the viewer may create nothing', async () => {
		await render({ caps: caps([]) });
		expect(newButton()).toBeUndefined();
	});

	it('lists only the creates the viewer may use', async () => {
		// a sales rep is offered New lead and never New role (platform.roles.manage); new-menu.test covers each entry
		await render({ caps: SALES_EXECUTIVE });
		const rep = newButton();
		rep.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await until(() => {
			const items = [...document.querySelectorAll('[role="menuitem"]')].map((i) =>
				i.textContent?.trim()
			);
			expect(items).toContain('New lead');
			expect(items).not.toContain('New role');
		});
		unmountAndReset();
		await render({ caps: CAN_CREATE_ROLE, path: '/settings/roles' });
		const trigger = newButton();
		expect(trigger).toBeDefined();
		trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await until(() =>
			expect(
				[...document.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent?.trim())
			).toEqual(['New role'])
		);
	});

	it('groups the creates by app, in the dock order', async () => {
		await render({ caps: OWNER });
		newButton().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await until(() => {
			const headings = [
				...document.querySelectorAll('[data-slot="dropdown-menu-group-heading"]')
			].map((h) => h.textContent?.trim());
			expect(headings.indexOf('Leads')).toBeGreaterThanOrEqual(0);
			expect(headings.indexOf('Leads')).toBeLessThan(headings.indexOf('Purchase'));
		});
	});

	it("n opens the app's first create", async () => {
		const { goto } = await import('$app/navigation');
		vi.mocked(goto).mockClear();
		await render({ caps: CAN_CREATE_ROLE, path: '/settings/roles' });
		const press = (el: Element) =>
			el.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true, cancelable: true }));
		press(document.body);
		expect(goto).toHaveBeenCalledWith('/settings/roles/new');
		// never while typing
		vi.mocked(goto).mockClear();
		const input = document.body.appendChild(document.createElement('input'));
		press(input);
		input.remove();
		expect(goto).not.toHaveBeenCalled();
	});

	it('n on the create entry page is a shallow replace: no navigation, no extra history entry', async () => {
		const { goto } = await import('$app/navigation');
		vi.mocked(goto).mockClear();
		await render({ path: '/leads/all' });
		document.body.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'n', bubbles: true, cancelable: true })
		);
		expect(goto).toHaveBeenCalledTimes(1);
		expect(goto).toHaveBeenCalledWith(
			'/leads/all?new=1',
			expect.objectContaining({ shallow: true, replace: true })
		);
	});

	it('n does nothing while the person has single-key shortcuts off (WCAG 2.1.4)', async () => {
		const { goto } = await import('$app/navigation');
		vi.mocked(goto).mockClear();
		await render({ caps: CAN_CREATE_ROLE, path: '/settings/roles' });
		document.documentElement.setAttribute('data-shortcuts', 'off');
		try {
			document.body.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'n', bubbles: true, cancelable: true })
			);
			expect(goto).not.toHaveBeenCalled();
		} finally {
			document.documentElement.removeAttribute('data-shortcuts');
		}
	});

	it('still offers New role inside a company (where role creation actually works)', async () => {
		sessionState.inTenantContext = true;
		try {
			await render({ caps: CAN_CREATE_ROLE, path: '/home' });
			expect(newButton()).toBeDefined();
		} finally {
			sessionState.inTenantContext = false;
		}
	});
});

/** The user pill: its name starts with what it shows, the monogram and the first name (WCAG 2.5.3). */
const USER_MENU = '[aria-label="AR Asha, user menu"]';

/** Opens the user menu and waits for its items (no fixed sleep). */
async function openUserMenu(): Promise<void> {
	const trigger = target.querySelector<HTMLElement>(USER_MENU)!;
	trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
	await vi.waitFor(() => expect(document.querySelector('[role="menuitem"]')).not.toBeNull());
	flushSync();
}

function unmountAndReset() {
	if (component) unmount(component);
	component = undefined;
	target.innerHTML = '';
}

describe('the phone bar', () => {
	// `phone:` only shows on a phone (CSS, tests/e2e/tabbar.spec.ts); the bar always carries the page's title
	const title = () => target.querySelector<HTMLElement>('[data-phone-title]')!;

	it('names the page: Home on the dashboard, the app inside one, the last crumb when a page sets them', async () => {
		await render({ path: '/home' });
		expect(title().textContent?.trim()).toBe('Home');
		unmount(component!);
		component = undefined;
		await render({ path: '/settings/roles' });
		expect(title().textContent?.trim()).toBe('Team');
		unmount(component!);
		component = undefined;
		const shell = createShellContext();
		shell.setCrumbs([{ label: 'Sales exec' }]);
		await render({ path: '/settings/roles', shell });
		expect(title().textContent?.trim()).toBe('Sales exec');
	});

	it('hides everything the phone does not show with the one phone condition', async () => {
		await render({ path: '/settings/roles', caps: CAN_CREATE_ROLE });
		const gone = [
			target.querySelector('nav[aria-label="You are here"]'),
			target.querySelector('a[aria-label="LeadKart home"]'),
			// the user pill's wrapper: the account lives in the tab bar's More sheet on a phone
			target.querySelector(`button${USER_MENU}`)!.parentElement
		];
		for (const el of gone) expect(el!.className).toContain('phone:hidden');
		// New is the tab bar's on a phone
		expect(newButton()!.className).toContain('phone:hidden');
		// the bell stays
		expect(target.querySelector('button[aria-label^="Notifications"]')!.className).not.toContain(
			'phone:hidden'
		);
	});
});

describe('the breadcrumb', () => {
	const crumb = () => target.querySelector<HTMLElement>('nav[aria-label="You are here"]')!;

	const words = () =>
		[...crumb().querySelectorAll('[data-crumb-text]')].map((e) => e.textContent?.trim());

	it('reads "Home > Team" on /settings/roles', async () => {
		await render({ path: '/settings/roles' });
		expect(words()).toEqual(['Home', 'Team']);
		const here = crumb().querySelector('[aria-current="page"]')!;
		expect(here.textContent?.trim()).toBe('Team');
		expect(crumb().querySelector('a[href$="home"]')).not.toBeNull();
	});

	it('is just "Home" (not a link) on the dashboard', async () => {
		await render({ path: '/home' });
		expect(words()).toEqual(['Home']);
		expect(crumb().querySelector('a')).toBeNull();
		expect(crumb().querySelector('[aria-current="page"]')).not.toBeNull();
	});

	it('appends the crumbs a page set', async () => {
		const shell = createShellContext();
		shell.setCrumbs([{ label: 'Sales exec' }]);
		await render({ path: '/settings/roles', shell });
		expect(words()).toEqual(['Home', 'Team', 'Sales exec']);
		expect(crumb().querySelector('[aria-current="page"]')!.textContent?.trim()).toBe('Sales exec');
	});

	it('makes the app step a link back to the app once page crumbs follow it', async () => {
		const shell = createShellContext();
		shell.setCrumbs([{ label: 'Sales exec' }]);
		await render({ path: '/settings/roles', shell });
		const team = [...crumb().querySelectorAll('a')].find((a) => a.textContent?.includes('Team'));
		expect(team).toBeDefined();
		expect(team!.getAttribute('href')).toMatch(/^\/settings\/(users|roles)$/);
	});

	it('the Home step is a house (not the brand mark or a grid); the Team step has its own glyph', async () => {
		await render({ path: '/settings/roles' });
		const home = crumb().querySelector('a[href$="home"] svg')!;
		expect(home.getAttribute('class')).toContain('lucide-house');
		const team = crumb().querySelector('[aria-current="page"] svg')!;
		expect(team.getAttribute('class')).toContain('lucide-user-cog');
	});

	it('hides its text below the bar-lg step (62.5rem of bar width) but keeps it in the accessible name', async () => {
		const shell = createShellContext();
		shell.setCrumbs([{ label: 'Sales exec' }]);
		await render({ path: '/settings/roles', shell });
		const texts = [...crumb().querySelectorAll('[data-crumb-text]')];
		expect(texts).toHaveLength(3);
		for (const t of texts) {
			// visually hidden by the container query on the bar; never display:none / aria-hidden
			expect(t.className).toContain('@max-bar-lg/bar:sr-only');
			expect(t.getAttribute('aria-hidden')).toBeNull();
		}
		expect(target.querySelector('header')!.className).toContain('@container/bar');
		expect(crumb().textContent).toContain('Team');
	});
});

describe('search, bell and user', () => {
	it('the search trough opens the command palette (click and Ctrl+K)', async () => {
		await render();
		// its name is what it shows, the placeholder word and the shortcut key (WCAG 2.5.3)
		const trough = target.querySelector<HTMLButtonElement>('button[aria-label="Search ⌘K"]')!;
		expect(trough).not.toBeNull();
		expect(document.querySelector('[role="dialog"]')).toBeNull();
		trough.click();
		await openDialog();
	});

	it('Ctrl+K opens the palette', async () => {
		await render();
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
		await openDialog();
	});

	it('the bell is named, and shows no badge when the count is 0', async () => {
		await render();
		const bell = target.querySelector<HTMLElement>('[data-slot="bell"]')!;
		expect(bell.getAttribute('aria-label') ?? bell.textContent).toContain('Notifications');
		expect(target.querySelector('[data-slot="badge"]')).toBeNull();
	});

	it('shows the unread count on the bell, and says nothing for the count a page load reads', async () => {
		unread.value = 3;
		await render();
		const bell = target.querySelector<HTMLElement>('[data-slot="bell"]')!;
		expect(bell.getAttribute('aria-label')).toBe('Notifications, 3 new');
		expect(target.querySelector('[data-slot="badge"]')?.textContent?.trim()).toBe('3');
		expect(target.querySelector('[role="status"]')?.textContent).toBe('');
		unread.value = undefined;
	});

	it('is inert while the forced password change is pending, and reads nothing (Go refuses every notification read then)', async () => {
		unread.value = 3;
		await render({ caps: { ...OWNER, must_change_password: true } });
		const bell = target.querySelector<HTMLButtonElement>('[data-slot="bell"]')!;
		expect(bell.disabled).toBe(true);
		expect(target.querySelector('[data-slot="badge"]')).toBeNull();
		expect(unread.getEnabled!()).toBe(false);
		unread.value = undefined;
	});

	it('is inert and reads nothing without the inbox read permission', async () => {
		denied.names.add('notifications.inbox.read');
		unread.value = 3;
		await render();
		expect(target.querySelector<HTMLButtonElement>('[data-slot="bell"]')!.disabled).toBe(true);
		expect(unread.getEnabled!()).toBe(false);
		denied.names.clear();
		unread.value = undefined;
	});

	it('reads the count while the caller may read the inbox', async () => {
		await render();
		expect(unread.getEnabled!()).toBe(true);
		expect(target.querySelector<HTMLButtonElement>('[data-slot="bell"]')!.disabled).toBe(false);
	});

	it('re-reads a stale count when the person navigates, once, and never a fresh or loading one (INB-I3)', async () => {
		unread.value = 2;
		await render();
		unread.refetch.mockClear();
		nav.after!();
		expect(unread.refetch).not.toHaveBeenCalled();
		unread.stale = true;
		unread.fetching = true;
		nav.after!();
		expect(unread.refetch).not.toHaveBeenCalled();
		unread.fetching = false;
		nav.after!();
		expect(unread.refetch).toHaveBeenCalledTimes(1);
		unread.stale = false;
		unread.value = undefined;
	});

	it('does not re-read on a navigation before the first read has landed', async () => {
		unread.stale = true;
		await render();
		unread.refetch.mockClear();
		nav.after!();
		expect(unread.refetch).not.toHaveBeenCalled();
		unread.stale = false;
	});

	it('opens the inbox overlay, named, on glass', async () => {
		await render();
		target.querySelector<HTMLElement>('[data-slot="bell"]')!.click();
		const overlay = await shown('[role="dialog"][aria-label="Notifications"]');
		expect(overlay.classList.contains('material-glass')).toBe(true);
	});

	it('closes the inbox when the command palette opens: one overlay glass at a time', async () => {
		await render();
		target.querySelector<HTMLElement>('[data-slot="bell"]')!.click();
		await shown('[role="dialog"][aria-label="Notifications"]');
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
		await until(() => {
			expect(document.querySelector('[role="dialog"][aria-label="Notifications"]')).toBeNull();
			expect(document.querySelector('[data-slot="dialog-content"]')).not.toBeNull();
		});
	});

	it('closes the overlay when a navigation has finished', async () => {
		await render();
		target.querySelector<HTMLElement>('[data-slot="bell"]')!.click();
		await shown('[role="dialog"][aria-label="Notifications"]');
		nav.after!();
		await until(() =>
			expect(document.querySelector('[role="dialog"][aria-label="Notifications"]')).toBeNull()
		);
	});

	it('the user pill carries the name and is a labelled menu trigger', async () => {
		await render();
		const trigger = target.querySelector<HTMLElement>(USER_MENU)!;
		expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
		expect(trigger.textContent).toContain('Asha');
	});

	it('each radio group of the user menu is named by its own heading', async () => {
		await render();
		await openUserMenu();
		const groups = [
			...document.querySelectorAll('[role="group"][data-slot="dropdown-menu-radio-group"]')
		];
		const names = groups.map((g) =>
			document.getElementById(g.getAttribute('aria-labelledby') ?? '')?.textContent?.trim()
		);
		expect(names).toEqual(['Colour palette', 'Dock position']);
	});

	it('the sidebar toggle, the mode button and the theme-settings button are gone (the user menu holds them)', async () => {
		await render();
		for (const name of [
			'Toggle sidebar',
			'Switch between light and dark mode',
			'Open theme settings'
		])
			expect(target.querySelector(`[aria-label="${name}"]`), name).toBeNull();
	});

	it('"Look and feel…" is in the user menu and asks the shell for the dialog', async () => {
		const shell = await render();
		await openUserMenu();
		const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((e) =>
			e.textContent?.includes('Look and feel')
		);
		expect(item, 'a Look and feel entry').toBeTruthy();
		expect(shell.lookAndFeelOpen).toBe(false);
		item!.click();
		flushSync();
		expect(shell.lookAndFeelOpen).toBe(true);
	});

	it('the menu renders every account entry, in list order, styled by its own flag', async () => {
		const { visibleAccountEntries } = await import('#lib/layouts/account-entries.ts');
		await render();
		await openUserMenu();
		const rendered = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].map((e) => ({
			label: e.textContent?.trim(),
			variant: e.getAttribute('data-variant')
		}));
		const expected = visibleAccountEntries(OWNER).map((entry) => ({
			label: get(_)(entry.labelKey),
			variant: entry.danger ? 'destructive' : 'default'
		}));
		expect(rendered).toEqual(expected);
		expect(expected.map((e) => e.label)).toEqual([
			'Account & Security',
			'Look and feel…',
			'Sign out'
		]);
	});

	const menuLabels = () =>
		[...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].map((e) =>
			e.textContent?.trim()
		);

	it('the menu has no Switch company for one company', async () => {
		await render({ caps: caps([], { companies: companies(1) }) });
		await openUserMenu();
		expect(menuLabels()).not.toContain('Switch company');
	});

	it('the menu lists Switch company right after Account for two companies', async () => {
		await render({ caps: caps([], { companies: companies(2) }) });
		await openUserMenu();
		expect(menuLabels()).toEqual([
			'Account & Security',
			'Switch company',
			'Look and feel…',
			'Sign out'
		]);
	});

	it('every icon-only control has an accessible name', async () => {
		await render();
		for (const b of target.querySelectorAll('button, a')) {
			const name = b.getAttribute('aria-label') || b.textContent?.trim();
			expect(name, b.outerHTML.slice(0, 120)).toBeTruthy();
		}
	});
});
