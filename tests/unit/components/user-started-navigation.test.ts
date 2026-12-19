/**
 * A navigation the USER starts from the user menu or the command palette is a real link: the leave guard sees it as a
 * `link` navigation (a dirty form asks once; a clean one just goes), and open-in-new-tab / middle click work.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { shown, until } from '../helpers/wait.ts';
import { fakeRouter } from '../helpers/fake-router.svelte.ts';
import { guardInRoot } from '../helpers/guard-root.svelte.ts';

const router = vi.hoisted(() => ({ beforeNavigate: undefined as unknown as (cb: never) => void }));
const gotoSpy = vi.hoisted(() => vi.fn());
vi.mock('$app/navigation', () => ({
	beforeNavigate: (cb: never) => router.beforeNavigate(cb),
	// a menu link must never use goto; the one that does is the palette person hit, which carries page state
	goto: gotoSpy,
	invalidate: vi.fn()
}));
vi.mock('#lib/api/query-client.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useStepUpSignal: () => ({ needed: false, raise: () => {}, clear: () => {} })
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...(await import('../stubs/step-up-stub.ts')),
	session: {
		principal: { email: 'asha@acme.test' },
		capabilities: null,
		inTenantContext: false,
		canAny: () => true,
		can: () => true,
		logout: vi.fn()
	}
}));
vi.mock('#lib/features/search/queries.ts', () => ({
	omniSearchQuery: () => ({
		data: {
			persons: [{ id: 'p1', first_name: 'Ravi', last_name: 'Kumar', email: 'ravi@acme.test' }],
			tenants: [{ id: 't1', slug: 'acme', display_name: 'Acme', legal_name: 'Acme Ltd' }]
		},
		isPending: false
	})
}));
const scope = vi.hoisted(() => ({
	enter: undefined as unknown as () => void,
	exit: undefined as unknown as () => void
}));
vi.mock('#lib/features/operator/index.ts', async () => ({
	// entering asks for a reason first (ADR 0076 P3): the palette starts the real entry, which opens the dialog
	EnterScopeDialog: (await import('../stubs/EnterScopeDialogStub.svelte')).default,
	createEnterScope: (await import('#lib/features/operator/scope/enter-scope.svelte.ts'))
		.createEnterScope,
	PERSON_PANE: 'person'
}));
vi.mock('#lib/features/operator/scope/queries.ts', () => import('../stubs/scope-queries-stub.ts'));
vi.mock('#lib/features/operator/scope/index.ts', () => ({
	exitScopeMutation: () => ({ mutate: () => scope.exit(), isPending: false })
}));
vi.mock('$app/state', () => ({
	page: {
		data: { tenantContext: { displayName: 'Acme', isPlatform: false } },
		url: new URL('http://x/')
	}
}));
vi.mock('#lib/config/nav.ts', () => ({ visibleNav: () => [] }));

import UserMenu from '../stubs/UserMenuHost.svelte';
import TenantContextBanner from '#lib/layouts/TenantContextBanner.svelte';
import CommandPalette from '#lib/features/search/components/CommandPalette.svelte';
import { releaseLeaveGuards } from '#lib/hooks/use-leave-guard.svelte.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let r: ReturnType<typeof fakeRouter>;
let dirty = false;
let disposeGuard: (() => void) | undefined;
let ask: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	scope.enter = vi.fn();
	scope.exit = vi.fn();
	Element.prototype.scrollIntoView = vi.fn();
	dirty = false;
	r = fakeRouter();
	router.beforeNavigate = r.beforeNavigate as never;
	ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
	// the page's form, with or without unsaved input
	disposeGuard = guardInRoot(() => dirty);
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	disposeGuard?.();
	r.dispose();
	target.remove();
	document.body.innerHTML = '';
	releaseLeaveGuards(false);
	vi.restoreAllMocks();
});

/** Opens the user menu and answers its Account link once the menu shows it. */
async function openUserMenu() {
	component = mount(UserMenu, { target });
	flushSync();
	const trigger = target.querySelector<HTMLElement>('[aria-haspopup="menu"]')!;
	trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
	return shown<HTMLAnchorElement>('[role="menuitem"][href]');
}

/** Opens the palette, searches "ravi", and answers the person hit once it is listed. */
async function openPalette() {
	const onOpenChange = vi.fn();
	component = mount(CommandPalette, { target, props: { open: true, onOpenChange } });
	const input = await shown<HTMLInputElement>('input[aria-label="Search"]');
	input.value = 'ravi';
	input.dispatchEvent(new Event('input', { bubbles: true }));
	return { onOpenChange, hit: await shown('[role="option"]', 'Ravi Kumar') };
}

describe('the user menu "Account" entry', () => {
	it('is a real link to the account page', async () => {
		const link = await openUserMenu();
		expect(link, 'a menu item rendered as <a href>').not.toBeNull();
		expect(link!.getAttribute('href')).toBe('settings/account/security');
		expect(link!.textContent).toContain('Account');
	});

	it('dirty form: asks once and stays when declined', async () => {
		dirty = true;
		const link = await openUserMenu();
		link!.click();
		expect(ask).toHaveBeenCalledTimes(1);
		expect(r.navigated).toEqual([]);
	});

	it('dirty form, confirmed: asks once and goes', async () => {
		dirty = true;
		ask.mockReturnValue(true);
		const link = await openUserMenu();
		link!.click();
		expect(ask).toHaveBeenCalledTimes(1);
		expect(r.navigated).toEqual(['settings/account/security']);
	});

	it('clean form: navigates without asking', async () => {
		const link = await openUserMenu();
		link!.click();
		expect(ask).not.toHaveBeenCalled();
		expect(r.navigated).toEqual(['settings/account/security']);
	});
});

describe('the command palette person hits', () => {
	// A person's id never reaches the URL (CLAUDE.md rule 10): the hit opens the People app with the person selected
	// as history state. That is a `goto`, which the leave guard ignores, so the hit asks `confirmLeave` first.
	beforeEach(() => gotoSpy.mockReset());

	it('opens the People app with the person as page state, the URL carrying no id', async () => {
		const { hit, onOpenChange } = await openPalette();
		hit.click();
		await until(() => expect(gotoSpy).toHaveBeenCalledTimes(1));
		expect(ask).not.toHaveBeenCalled();
		const [href, options] = gotoSpy.mock.calls[0] as [string, { state: unknown }];
		expect(href).toContain('operator/persons');
		expect(href).not.toContain('p1');
		// the entry the People app's pane reads, added by the palette: closing it never goes Back off the page
		expect(options).toEqual({ state: { pane: { key: 'person', id: 'p1', depth: 0 } } });
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('dirty form: asks once, and goes nowhere when declined', async () => {
		dirty = true;
		const { hit, onOpenChange } = await openPalette();
		hit.click();
		await until(() => expect(ask).toHaveBeenCalledTimes(1));
		expect(gotoSpy).not.toHaveBeenCalled();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
	});

	it('dirty form, confirmed: goes with the person as state', async () => {
		dirty = true;
		ask.mockReturnValue(true);
		const { hit } = await openPalette();
		hit.click();
		await until(() => expect(gotoSpy).toHaveBeenCalledTimes(1));
		expect(ask).toHaveBeenCalledTimes(1);
	});
});

describe('entering or leaving a company moves the page: a user action, asked about first', () => {
	const tenantHit = () =>
		[...document.querySelectorAll<HTMLElement>('[role="option"]')].find((el) =>
			el.textContent?.includes('Acme Ltd')
		) ?? null;

	it('Exit on the banner: dirty and declined leaves the scope alone; clean exits', () => {
		component = mount(TenantContextBanner, { target });
		flushSync();
		const exit = () =>
			[...target.querySelectorAll('button')].find((b) => b.textContent?.includes('Exit'))!;
		dirty = true;
		exit().click();
		expect(ask).toHaveBeenCalledTimes(1);
		expect(scope.exit).not.toHaveBeenCalled();
		dirty = false;
		exit().click();
		expect(ask).toHaveBeenCalledTimes(1);
		expect(scope.exit).toHaveBeenCalledOnce();
	});

	it('the palette tenant hit: dirty and declined leaves the scope alone; clean asks for the reason, and the palette closes', async () => {
		const { onOpenChange } = await openPalette();
		const hit = tenantHit();
		expect(hit, 'the tenant hit').not.toBeNull();
		const reasonDialog = () => document.querySelector('[data-testid="enter-scope-dialog"]');
		dirty = true;
		hit!.click();
		flushSync();
		expect(ask).toHaveBeenCalledTimes(1);
		expect(reasonDialog()).toBeNull();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
		dirty = false;
		hit!.click();
		flushSync();
		expect(reasonDialog()?.getAttribute('data-slug')).toBe('acme');
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});

describe('signing out from the user menu (M-5)', () => {
	beforeEach(async () => (await logout()).mockClear());
	/** Picks Sign out from the user menu and waits until `outcome` holds. */
	async function signOut(outcome: () => void) {
		await openUserMenu();
		(await shown('[role="menuitem"]', 'Sign out')).click();
		await until(outcome);
	}
	const logout = async () =>
		(await import('#lib/features/auth/index.ts')).session.logout as ReturnType<typeof vi.fn>;

	it('dirty form: asks once BEFORE the request; declining changes nothing', async () => {
		dirty = true;
		await signOut(() => expect(ask).toHaveBeenCalledTimes(1));
		expect(await logout()).not.toHaveBeenCalled();
	});

	it('dirty form, confirmed: asks once, then signs out', async () => {
		dirty = true;
		ask.mockReturnValue(true);
		const out = await logout();
		await signOut(() => expect(out).toHaveBeenCalledTimes(1));
		expect(ask).toHaveBeenCalledTimes(1);
	});

	it('guards already released (a security reset or a sign-out in flight): never asks', async () => {
		dirty = true;
		releaseLeaveGuards(true);
		const out = await logout();
		await signOut(() => expect(out).toHaveBeenCalledTimes(1));
		expect(ask).not.toHaveBeenCalled();
	});

	it('clean form: signs out without asking', async () => {
		const out = await logout();
		await signOut(() => expect(out).toHaveBeenCalledTimes(1));
		expect(ask).not.toHaveBeenCalled();
	});
});
