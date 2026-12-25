/**
 * The phone tab bar: the top four apps by `phonePriority` around a centre New, then More (the apps beyond four
 * and the account: Account, Look and feel, Sign out), the same create list as the top bar's New, names that are
 * never cut, and the bulk bar taking the bar's place while rows are selected. Its look (phone-only, safe areas, label size, blur budget) is tests/e2e/tabbar.spec.ts.
 */
import { flushSync, mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedPathname } from '$app/types';
import { APPS, appHref, visibleApps, visibleCreates, type AppKey } from '#lib/config/nav.ts';
import { createBulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
import { createShellBottomSlot } from '#lib/layouts/shell-bottom-slot.svelte.ts';
import { createShellContext } from '#lib/layouts/shell-context.svelte.ts';
import { tabLayout } from '#lib/layouts/tab-bar.ts';
import { caps, companies, NEW_TENANT_ADMIN, OWNER, persona } from '../../support/go-personas.ts';
import type { Capabilities } from '#lib/features/auth/capabilities.ts';
import { signOut } from '#lib/layouts/sign-out.ts';
import TabBarHost from '../stubs/TabBarHost.svelte';
import { fakeScrollRow, lefts } from '../helpers/scroll-row.ts';

vi.mock('#lib/layouts/sign-out.ts', () => ({ signOut: vi.fn() }));
// the More sheet names the signed-in person; the real session reads the router's page state
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { principal: { email: 'asha@acme.test' } }
}));

const pick = (...keys: AppKey[]) => keys.map((k) => APPS.find((a) => a.key === k)!);
const ALL = APPS;
const CAN_CREATE = caps(['platform.roles.manage']);

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

function render(
	opts: {
		apps?: ReturnType<typeof pick>;
		current?: AppKey | null;
		caps?: Capabilities | null;
		selection?: ReturnType<typeof createBulkSelection<{ id: string }>>;
		slot?: ReturnType<typeof createShellBottomSlot>;
		shell?: ReturnType<typeof createShellContext>;
	} = {}
) {
	const slot = opts.slot ?? createShellBottomSlot();
	const shell = opts.shell ?? createShellContext();
	component = mount(TabBarHost, {
		target,
		props: {
			slot,
			shell,
			selection: opts.selection,
			apps: opts.apps ?? ALL,
			current: opts.current === undefined ? 'home' : opts.current,
			caps: opts.caps === undefined ? CAN_CREATE : opts.caps,
			inTenantContext: false
		}
	});
	flushSync();
	return { slot, shell };
}

const bar = () => target.querySelector<HTMLElement>('[data-shell="tabbar"]')!;
const tabs = () => [...bar().querySelectorAll<HTMLAnchorElement>('nav a[data-app]')];
const keys = () => tabs().map((a) => a.getAttribute('data-app'));
const newButton = () => bar().querySelector<HTMLButtonElement>('button[aria-label="New"]');
const moreButton = () => bar().querySelector<HTMLButtonElement>('button[data-more]');

beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	vi.restoreAllMocks();
});

describe('tabLayout', () => {
	it('takes the top four by phonePriority, not by catalogue order', () => {
		const { tabs: top, more } = tabLayout(ALL);
		// home 100, leads 90, orders 80, companies 70 | payments 65, marketplace 62, stock 60, dispatch 55, team 50,
		// purchase 47, reports 45, tasks 42, settings 40, supply 35, people 30
		expect(top.map((a) => a.key)).toEqual(['home', 'leads', 'orders', 'companies']);
		expect(more.map((a) => a.key)).toEqual([
			'payments',
			'marketplace',
			'stock',
			'dispatch',
			'team',
			'purchase',
			'reports',
			'tasks',
			'settings',
			'supply',
			'people'
		]);
	});

	it('splits the tabs evenly around New, and has nothing behind More up to four apps', () => {
		const two = tabLayout(pick('home', 'settings'));
		expect([two.before.length, two.after.length, two.more.length]).toEqual([1, 1, 0]);
		const four = tabLayout(pick('home', 'leads', 'orders', 'stock'));
		expect([four.before.length, four.after.length, four.more.length]).toEqual([2, 2, 0]);
		const three = tabLayout(pick('home', 'leads', 'settings'));
		expect([three.before.length, three.after.length]).toEqual([2, 1]);
	});

	it('is the same for the same viewer however the catalogue is ordered', () => {
		const shuffled = [...ALL].reverse();
		expect(tabLayout(shuffled).tabs.map((a) => a.key)).toEqual(
			tabLayout(ALL).tabs.map((a) => a.key)
		);
	});
});

describe('the tabs', () => {
	it('a viewer with two apps gets two tabs, New and a More that is never empty (it holds the account)', async () => {
		render({ apps: pick('home', 'settings') });
		expect(keys()).toEqual(['home', 'settings']);
		expect(newButton()).not.toBeNull();
		expect(moreButton()).not.toBeNull();
		moreButton()!.click();
		flushSync();
		await tick();
		const sheet = document.body.querySelector('[data-slot="sheet-content"]')!;
		// no more apps to list, but Account, Look and feel and Sign out are there
		expect(sheet.querySelectorAll('a[data-app]')).toHaveLength(0);
		expect(sheet.textContent).toContain('Sign out');
	});

	it('a viewer with eight apps gets four tabs, New and More', () => {
		render();
		expect(keys()).toEqual(['home', 'leads', 'orders', 'companies']);
		expect(newButton()).not.toBeNull();
		expect(moreButton()).not.toBeNull();
	});

	it('exactly four apps: four tabs, and More only for the account', () => {
		render({ apps: pick('home', 'leads', 'orders', 'stock') });
		expect(tabs()).toHaveLength(4);
		expect(tabLayout(pick('home', 'leads', 'orders', 'stock')).more).toEqual([]);
		expect(moreButton()).not.toBeNull();
	});

	it('New sits in the middle of the tabs', () => {
		render();
		const row = [...bar().querySelectorAll('nav [data-scroll-track] > :is(a, button)')];
		const at = row.findIndex((e) => e.getAttribute('aria-label') === 'New');
		expect(at).toBe(2);
	});

	it('every tab is named by its app and carries a visible label', () => {
		render();
		expect(tabs().map((a) => a.getAttribute('aria-label'))).toEqual([
			'Home',
			'Leads',
			'Orders',
			'Companies'
		]);
		for (const a of tabs()) {
			const label = a.querySelector(':scope > span:not([data-app-pebble])')!;
			expect(label.textContent?.trim()).toBe(a.getAttribute('aria-label'));
			// text-xs is 12px: nothing a person reads is smaller
			expect(label.classList.contains('text-xs')).toBe(true);
			// a name is never cut ("Companies" at 360 px): no ellipsis, no wrapping, and the cell is as wide as its name
			expect(label.classList.contains('truncate')).toBe(false);
			expect(label.classList.contains('whitespace-nowrap')).toBe(true);
			expect(a.classList.contains('min-w-max')).toBe(true);
		}
		const more = moreButton()!;
		expect(more.classList.contains('min-w-max')).toBe(true);
		expect(more.querySelector('span:last-child')!.classList.contains('truncate')).toBe(false);
	});

	it('marks the current app, and More when the current app is behind it', () => {
		render({ current: 'orders' });
		expect(
			tabs()
				.filter((a) => a.getAttribute('aria-current') === 'page')
				.map((a) => a.getAttribute('data-app'))
		).toEqual(['orders']);
		expect(moreButton()!.getAttribute('data-on')).toBe('false');
		unmount(component!);
		component = undefined;
		target.innerHTML = '';
		render({ current: 'stock' });
		expect(moreButton()!.getAttribute('data-on')).toBe('true');
		expect(tabs().some((a) => a.hasAttribute('aria-current'))).toBe(false);
	});

	it('a tab opens the app on the first page this viewer can open (appHref), not on a page they are refused', () => {
		const member = persona({});
		const apps = visibleApps(member, false);
		// the two apps alone: a member holds more apps than the bar has tabs
		render({ apps: apps.filter((a) => a.key === 'home' || a.key === 'settings'), caps: member });
		const settings = apps.find((a) => a.key === 'settings')!;
		const link = bar().querySelector<HTMLAnchorElement>('a[data-app="settings"]')!;
		expect(link.getAttribute('href')).toBe(appHref(settings, member, false));
		// a member's Settings is never Tenant Settings
		expect(link.getAttribute('href')).not.toBe('/settings/tenant');
	});

	it('a href override wins (a host that knows better)', () => {
		component = mount(TabBarHost, {
			target,
			props: {
				slot: createShellBottomSlot(),
				shell: createShellContext(),
				apps: pick('home', 'settings'),
				current: 'home',
				caps: null,
				inTenantContext: false,
				href: (app: { key: string }) => `/x?app=${app.key}` as ResolvedPathname
			}
		});
		flushSync();
		expect(tabs().map((a) => a.getAttribute('href'))).toEqual(['/x?app=home', '/x?app=settings']);
	});
});

describe('New', () => {
	it('is the top bar’s create list: the same function, so the same entries', async () => {
		render({ caps: CAN_CREATE });
		newButton()!.click();
		flushSync();
		await tick();
		const entries = [...document.body.querySelectorAll('[data-slot="dropdown-menu-content"] a')];
		expect(entries.map((e) => e.textContent?.trim())).toEqual(
			visibleCreates(CAN_CREATE, false).map((c) => c.label)
		);
		expect(entries.map((e) => e.getAttribute('href'))).toEqual(
			visibleCreates(CAN_CREATE, false).map((c) => c.href)
		);
	});

	it('a viewer who may create nothing gets no New: four tabs, no centre button', () => {
		const nothing = caps(['identity.users.read']);
		expect(visibleCreates(nothing, false)).toEqual([]);
		render({ caps: nothing });
		expect(newButton()).toBeNull();
		expect(tabs()).toHaveLength(4);
	});

	it('no capabilities, no New', () => {
		render({ caps: null });
		expect(newButton()).toBeNull();
	});

	it('is filled, and tonal once the page has a main action of its own', () => {
		const shell = createShellContext();
		render({ shell });
		const filled = newButton()!.className;
		shell.setPrimaryAction(true);
		flushSync();
		expect(newButton()!.className).not.toBe(filled);
	});

	it('its menu is milk, never glass: a phone keeps at most two blurred layers', async () => {
		render();
		newButton()!.click();
		flushSync();
		await tick();
		const menu = document.body.querySelector('[data-slot="dropdown-menu-content"]')!;
		expect(menu.classList.contains('material-milk')).toBe(true);
		expect(menu.classList.contains('material-glass')).toBe(false);
	});

	it('uses a real owner’s caps the way the top bar does', () => {
		for (const who of [OWNER, NEW_TENANT_ADMIN]) {
			render({ apps: visibleApps(who, false), caps: who });
			const wants = visibleCreates(who, false).length > 0;
			expect(newButton() !== null).toBe(wants);
			unmount(component!);
			component = undefined;
			target.innerHTML = '';
		}
	});
});

describe('More', () => {
	it('opens a sheet with the apps that have no tab, each opening its app', async () => {
		render({ current: 'stock' });
		moreButton()!.click();
		flushSync();
		await tick();
		const sheet = document.body.querySelector('[data-slot="sheet-content"]')!;
		expect(sheet).not.toBeNull();
		const links = [...sheet.querySelectorAll<HTMLAnchorElement>('a[data-app]')];
		expect(links.map((a) => a.getAttribute('data-app'))).toEqual([
			'payments',
			'marketplace',
			'stock',
			'dispatch',
			'team',
			'purchase',
			'reports',
			'tasks',
			'settings',
			'supply',
			'people'
		]);
		expect(
			links.find((a) => a.getAttribute('data-app') === 'stock')!.getAttribute('aria-current')
		).toBe('page');
		for (const a of links) {
			const app = APPS.find((x) => x.key === a.getAttribute('data-app'))!;
			expect(a.getAttribute('href')).toBe(appHref(app, CAN_CREATE, false));
		}
		// milk, not glass
		expect(sheet.classList.contains('material-milk')).toBe(true);
	});

	it('holds the account: Account, Look and feel and Sign out, each one tap from the sheet', async () => {
		const { shell } = render({ apps: pick('home', 'settings') });
		moreButton()!.click();
		flushSync();
		await tick();
		const sheet = document.body.querySelector('[data-slot="sheet-content"]')!;
		const row = (text: string) =>
			[...sheet.querySelectorAll<HTMLElement>('a, button')].find((e) =>
				e.textContent?.includes(text)
			)!;
		expect(row('Account').getAttribute('href')).toBe('settings/account/security');
		// Look and feel asks the shell for its dialog and closes the sheet
		expect(shell.lookAndFeelOpen).toBe(false);
		row('Look and feel').click();
		flushSync();
		await tick();
		expect(shell.lookAndFeelOpen).toBe(true);
		const left = document.body.querySelector('[data-slot="sheet-content"]');
		expect(left === null || left.getAttribute('data-state') === 'closed').toBe(true);
		// Sign out runs the one sign-out flow (the user menu's)
		moreButton()!.click();
		flushSync();
		await tick();
		const again = document.body.querySelector('[data-slot="sheet-content"]')!;
		[...again.querySelectorAll<HTMLElement>('button')]
			.find((e) => e.textContent?.includes('Sign out'))!
			.click();
		flushSync();
		expect(signOut).toHaveBeenCalledTimes(1);
	});
});

describe('the More sheet account rows', () => {
	it('the sheet renders every account entry, in list order, styled by its own flag', async () => {
		const { visibleAccountEntries } = await import('#lib/layouts/account-entries.ts');
		render({ apps: pick('home', 'settings') });
		moreButton()!.click();
		flushSync();
		await tick();
		const account = document.body.querySelector('[data-slot="sheet-content"] section')!;
		const rendered = [...account.querySelectorAll<HTMLElement>('a, button')].map((e) => ({
			label: e.textContent?.trim(),
			danger: e.classList.contains('text-destructive')
		}));
		const expected = visibleAccountEntries(CAN_CREATE).map((entry) => ({
			label: get(_)(entry.labelKey),
			danger: entry.danger === true
		}));
		expect(rendered).toEqual(expected);
		expect(expected.map((e) => e.label)).toEqual([
			'Account & Security',
			'Look and feel…',
			'Sign out'
		]);
	});
});

describe('Switch company in the More sheet', () => {
	const rows = () =>
		[
			...document.body.querySelectorAll<HTMLElement>(
				'[data-slot="sheet-content"] section a, section button'
			)
		].map((e) => e.textContent?.trim());
	const open = async (companies: Capabilities['companies']) => {
		render({
			apps: pick('home', 'settings'),
			caps: caps(['platform.roles.manage'], { companies })
		});
		moreButton()!.click();
		flushSync();
		await tick();
	};

	it('lists it, as a link to the picker, for two companies', async () => {
		await open(companies(2));
		expect(rows()).toContain('Switch company');
		const link = [...document.body.querySelectorAll<HTMLAnchorElement>('a')].find(
			(a) => a.textContent?.trim() === 'Switch company'
		);
		expect(link?.getAttribute('href')).toMatch(/\/choose-company$/);
	});

	it('leaves it out for one company', async () => {
		await open(companies(1));
		expect(rows()).not.toContain('Switch company');
	});
});

describe('the bulk bar takes the tab bar’s place', () => {
	function withSelection(phone: boolean) {
		const selection = createBulkSelection<{ id: string }>();
		const slot = createShellBottomSlot();
		// jsdom has no layout: the tab bar learns it is on screen (the phone shell) from its client rects
		vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(() =>
			phone ? ([{}] as unknown as DOMRectList) : ([] as unknown as DOMRectList)
		);
		render({ selection, slot });
		expect(slot.phone).toBe(phone);
		return { selection, slot };
	}
	const text = () => target.textContent ?? '';

	it('on a phone, selecting rows swaps the tabs for the bulk bar in the same capsule', () => {
		const { selection, slot } = withSelection(true);
		expect(tabs()).toHaveLength(4);
		expect(bar().getAttribute('data-occupant')).toBe('tabs');

		selection.toggle('a');
		selection.toggle('b');
		flushSync();
		expect(slot.occupant).toBe('bulk');
		expect(bar().getAttribute('data-occupant')).toBe('bulk');
		expect(bar().textContent).toContain('Selected: 2');
		expect(bar().textContent).toContain('Archive');
		expect(tabs()).toHaveLength(0);
		expect(newButton()).toBeNull();
		// ONE bulk bar: not also in place, where a second bar would be a second blurred layer
		expect(text().match(/Selected: 2/g)).toHaveLength(1);
		expect(target.querySelectorAll('.material-bar')).toHaveLength(1);
	});

	it('the bulk bar in the tabs place shows neither arrow nor fade, even when the tabs had more past an edge', () => {
		const { selection } = withSelection(true);
		const row = fakeScrollRow(() => bar().querySelector<HTMLElement>('nav[data-scroll-inside]'));
		row.lay(400, 320, 0);
		expect(bar().hasAttribute('data-scroll-forward')).toBe(true);
		selection.toggle('a');
		flushSync();
		expect(bar().querySelector('[data-scroll-cue]')).toBeNull();
		expect(bar().hasAttribute('data-scroll-forward')).toBe(false);
		vi.unstubAllGlobals();
	});

	it('clearing the selection gives the tabs back', () => {
		const { selection, slot } = withSelection(true);
		selection.toggle('a');
		flushSync();
		expect(bar().getAttribute('data-occupant')).toBe('bulk');
		selection.clear();
		flushSync();
		expect(slot.occupant).toBe('tabs');
		expect(bar().getAttribute('data-occupant')).toBe('tabs');
		expect(tabs()).toHaveLength(4);
		expect(text()).not.toContain('Selected:');
	});

	it('the Clear selection button in the slot empties the selection', () => {
		const { selection } = withSelection(true);
		selection.toggle('a');
		flushSync();
		const clear = [...bar().querySelectorAll('button')].find((b) =>
			/clear/i.test(b.textContent ?? '')
		)!;
		clear.click();
		flushSync();
		expect(selection.count).toBe(0);
		expect(tabs()).toHaveLength(4);
	});

	it('off the phone shell the bulk bar stays where the list put it and the tabs stay', () => {
		const { selection, slot } = withSelection(false);
		selection.toggle('a');
		flushSync();
		expect(slot.occupant).toBe('tabs');
		expect(bar().getAttribute('data-occupant')).toBe('tabs');
		expect(bar().textContent).not.toContain('Selected:');
		expect(text()).toContain('1 selected');
	});
});

// the dock's cue, the same everywhere (owner, 2026-12-04): below 360 px the cells outrun the bar
describe('a tab bar that outruns its room', () => {
	const scroller = () => bar()?.querySelector<HTMLElement>('nav[data-scroll-inside]');
	const arrow = (side: 'back' | 'forward') =>
		bar().querySelector<HTMLButtonElement>(`[data-scroll-cue="${side}"]`);
	let row: ReturnType<typeof fakeScrollRow>;
	beforeEach(() => {
		row = fakeScrollRow(scroller);
	});
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('shows a named arrow, out of the tab order, only at an edge with more tabs; none while they fit', () => {
		render();
		row.lay(360, 360);
		expect(arrow('back')!.hasAttribute('data-hidden')).toBe(true);
		expect(arrow('forward')!.hasAttribute('data-hidden')).toBe(true);
		row.lay(400, 320, 0);
		expect(arrow('forward')!.hasAttribute('data-hidden')).toBe(false);
		expect(bar().hasAttribute('data-scroll-forward')).toBe(true);
		row.lay(400, 320, 80);
		expect(arrow('back')!.hasAttribute('data-hidden')).toBe(false);
		expect(arrow('forward')!.hasAttribute('data-hidden')).toBe(true);
		expect(arrow('back')!.getAttribute('aria-label')).toBe('Show earlier apps');
		expect(arrow('forward')!.getAttribute('aria-label')).toBe('Show more apps');
		expect(arrow('forward')!.getAttribute('aria-controls')).toBe(scroller()!.id);
		expect(arrow('forward')!.tabIndex).toBe(-1);
	});

	it('keeps the current tab in view', () => {
		render({ current: 'companies' });
		const scrollBy = row.spyScrollBy();
		row.placeAt(scroller()!, 0, 320);
		row.placeAt(bar().querySelector('[aria-current="page"]')!, 330, 60);
		row.lay(400, 320, 0);
		expect(lefts(scrollBy)).toEqual([70]);
	});

	// it sits outside the page's scroller, like the dock: a vertical wheel over it has nothing else to scroll
	it('turns a vertical wheel sideways until the edge it points past', () => {
		render();
		row.lay(400, 320, 0);
		const down = row.wheel({ deltaY: 50 });
		expect(down.defaultPrevented).toBe(true);
		expect(scroller()!.scrollLeft).toBe(50);
		row.lay(400, 320, 80);
		expect(row.wheel({ deltaY: 50 }).defaultPrevented).toBe(false);
	});
});
