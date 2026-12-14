/**
 * createPaneSelection: the open record is a history entry. Back closes it, Forward opens it again, closing never
 * leaves the app, and a state app's id never reaches the URL (CLAUDE.md rule 10).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { createFakeHistory, type FakeHistory, type TestPage } from '../helpers/fake-history.ts';

const nav = vi.hoisted(() => ({
	page: undefined as unknown as TestPage,
	history: undefined as unknown as FakeHistory
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	nav.page = createReactiveUrlPage(new URL('http://localhost/settings/users?status=all'));
	return { page: nav.page };
});
vi.mock('$app/navigation', () => ({
	beforeNavigate: vi.fn(),
	goto: (to: string, opts?: { state?: App.PageState; replace?: boolean }) =>
		nav.history.goto(to, opts)
}));

import {
	createPaneSelection,
	listQuery,
	paneEntryState
} from '#lib/hooks/use-pane-selection.svelte.ts';
import { inRoot } from './root.svelte.ts';
import { guardInRoot } from '../helpers/guard-root.svelte.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
let dispose = () => {};

function stateApp() {
	const root = inRoot(() => createPaneSelection('member'));
	dispose = root.dispose;
	return root.value;
}

beforeEach(() => {
	nav.page.url = new URL('http://localhost/settings/users?status=all');
	nav.page.state = {};
	nav.history = createFakeHistory(nav.page);
});
afterEach(() => {
	dispose();
	nav.history.restore();
});

describe('createPaneSelection (state app)', () => {
	it('opening a record adds a history entry; Back closes it and Forward opens it again', () => {
		const pane = stateApp();
		pane.open(A);
		flushSync();
		expect(pane.id).toBe(A);
		expect(nav.history.length).toBe(2);
		nav.history.back();
		flushSync();
		expect(pane.id).toBeNull();
		nav.history.forward();
		flushSync();
		expect(pane.id).toBe(A);
	});

	it('never puts the id in the URL: the entry is shallow and keeps the path and the filters', () => {
		const pane = stateApp();
		pane.open(A);
		expect(nav.page.url.href).toBe('http://localhost/settings/users?status=all');
		expect(nav.history.calls[0].opts).toMatchObject({ shallow: true });
		expect(JSON.stringify(nav.history.calls)).not.toContain(`users/${A}`);
	});

	it('picking another row while one is open swaps the entry; a drill adds one, and Back returns to it', () => {
		const pane = stateApp();
		pane.open(A);
		pane.open(B);
		expect(nav.history.length).toBe(2);
		pane.drill(A);
		expect(nav.history.length).toBe(3);
		nav.history.back();
		flushSync();
		expect(pane.id).toBe(B);
	});

	it('close goes back over every entry the pane added, to the list', () => {
		const pane = stateApp();
		pane.open(A);
		pane.drill(B);
		pane.close();
		flushSync();
		expect(pane.id).toBeNull();
		expect(nav.history.index).toBe(0);
	});

	it('a filter changed while a record is open survives the close: closed in place, nothing pushed', () => {
		const pane = stateApp();
		pane.open(A);
		// what createUrlFilters does: rewrite the entry in place, keeping page.state
		void nav.history.goto('/settings/users?status=active', {
			state: nav.page.state,
			replace: true
		});
		flushSync();
		expect(pane.id).toBe(A);
		const before = nav.history.length;
		pane.close();
		flushSync();
		expect(pane.id).toBeNull();
		expect(nav.page.url.search).toBe('?status=active');
		expect(nav.history.length).toBe(before);
		expect(nav.history.index).toBe(1);
	});

	it('an entry the pane did not add (the command palette) is closed in place, never Back off the page', () => {
		nav.page.state = paneEntryState('member', A);
		nav.history = createFakeHistory(nav.page);
		const pane = stateApp();
		expect(pane.id).toBe(A);
		pane.detailOpen = false;
		flushSync();
		expect(pane.id).toBeNull();
		expect(nav.history.length).toBe(1);
		expect(nav.history.index).toBe(0);
	});

	it("another app's pane state is not this pane's", () => {
		nav.page.state = paneEntryState('person', A);
		const pane = stateApp();
		expect(pane.id).toBeNull();
	});
});

describe('createPaneSelection (path app)', () => {
	function pathApp() {
		const root = inRoot(() =>
			createPaneSelection('lead', {
				id: () => /\/leads\/mine\/([^/?]+)/.exec(nav.page.url.pathname)?.[1],
				path: (id) =>
					id ? `/leads/mine/${id}${nav.page.url.search}` : `/leads/mine${nav.page.url.search}`
			})
		);
		dispose = root.dispose;
		return root.value;
	}

	beforeEach(() => {
		nav.page.url = new URL('http://localhost/leads/mine?stage=new');
		nav.history = createFakeHistory(nav.page);
	});

	it('closing returns to the list entry instead of piling a new one on top', () => {
		const pane = pathApp();
		pane.open(A);
		flushSync();
		expect(nav.page.url.pathname).toBe(`/leads/mine/${A}`);
		pane.close();
		flushSync();
		expect(nav.page.url.href).toBe('http://localhost/leads/mine?stage=new');
		expect(nav.history.length).toBe(2);
		expect(nav.history.index).toBe(0);
	});

	it('a record reached by a link or a reload closes in place to its list', () => {
		nav.page.url = new URL(`http://localhost/leads/mine/${A}?stage=new`);
		nav.history = createFakeHistory(nav.page);
		const pane = pathApp();
		pane.close();
		flushSync();
		expect(nav.page.url.href).toBe('http://localhost/leads/mine?stage=new');
		expect(nav.history.length).toBe(1);
	});

	/** what useUrlTab does inside the open record: rewrite `?tab=` in place, keeping page.state */
	function changeDetailTab(tab: string) {
		const url = new URL(nav.page.url.href);
		url.searchParams.set('tab', tab);
		void nav.history.goto(`${url.pathname}${url.search}`, { state: nav.page.state, replace: true });
		flushSync();
	}

	it("a tab changed inside the open record is the record's, not the list's: close still goes Back, no tab left", () => {
		const pane = pathApp();
		pane.open(A);
		flushSync();
		changeDetailTab('reminders');
		expect(nav.page.url.search).toBe('?stage=new&tab=reminders');
		const go = vi.mocked(window.history.go);
		go.mockClear();
		const calls = nav.history.calls.length;
		pane.close();
		flushSync();
		// Back to the list entry: nothing rewritten, nothing left on top but the Forward entry
		expect(go).toHaveBeenCalledWith(-1);
		expect(nav.history.calls).toHaveLength(calls);
		expect(nav.history.index).toBe(0);
		expect(nav.history.length).toBe(2);
		expect(nav.page.url.href).toBe('http://localhost/leads/mine?stage=new');
	});

	it('a filter and a tab changed while open: closed in place, the filter kept and the tab dropped', () => {
		const pane = pathApp();
		pane.open(A);
		flushSync();
		void nav.history.goto(`/leads/mine/${A}?stage=won`, { state: nav.page.state, replace: true });
		flushSync();
		changeDetailTab('reminders');
		pane.close();
		flushSync();
		expect(nav.page.url.href).toBe('http://localhost/leads/mine?stage=won');
		expect(nav.history.length).toBe(2);
		expect(nav.history.index).toBe(1);
	});

	it('the next record opened from the open one starts on its own first tab', () => {
		const pane = pathApp();
		pane.open(A);
		flushSync();
		changeDetailTab('reminders');
		pane.open(B);
		flushSync();
		expect(nav.page.url.href).toBe(`http://localhost/leads/mine/${B}?stage=new`);
		pane.close();
		flushSync();
		expect(nav.history.index).toBe(0);
	});

	it('a plain click on a row link opens through the history; a modified click is left to the browser', () => {
		const pane = pathApp();
		const ctrl = new MouseEvent('click', { button: 0, ctrlKey: true, cancelable: true });
		pane.linkClick(A)(ctrl);
		expect(ctrl.defaultPrevented).toBe(false);
		expect(nav.history.calls).toHaveLength(0);
		const plain = new MouseEvent('click', { button: 0, cancelable: true });
		pane.linkClick(A)(plain);
		expect(plain.defaultPrevented).toBe(true);
		expect(nav.history.calls).toHaveLength(1);
	});
});

/**
 * Every move is a `goto` or a shallow Back, which `beforeNavigate` never questions: with unsaved input in the open
 * record (a form, an activation whose temporary passwords are still on screen) the pane asks first, and a "stay"
 * leaves everything where it is.
 */
describe('createPaneSelection asks before it leaves unsaved input', () => {
	let dirty = true;
	let disposeGuard = () => {};
	beforeEach(() => {
		dirty = true;
		disposeGuard = guardInRoot(() => dirty, 'Leave the passwords?');
	});
	afterEach(() => {
		disposeGuard();
		vi.restoreAllMocks();
	});

	const plain = () => new MouseEvent('click', { button: 0, cancelable: true });

	it('declined: open, drill, close and a row link click all stay on the open record', () => {
		const pane = stateApp();
		dirty = false;
		pane.open(A);
		flushSync();
		dirty = true;
		const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
		const calls = nav.history.calls.length;
		pane.open(B);
		pane.drill(B);
		pane.close();
		pane.detailOpen = false;
		const click = plain();
		pane.linkClick(B)(click);
		flushSync();
		expect(ask).toHaveBeenCalledTimes(5);
		expect(ask).toHaveBeenCalledWith('Leave the passwords?');
		expect(click.defaultPrevented).toBe(true); // the browser does not follow the link either
		expect(pane.id).toBe(A);
		expect(nav.history.calls).toHaveLength(calls);
		expect(nav.history.index).toBe(1);
	});

	it('agreed: the move goes as before', () => {
		const pane = stateApp();
		const ask = vi.spyOn(window, 'confirm').mockReturnValue(true);
		pane.open(A);
		pane.open(B);
		flushSync();
		expect(pane.id).toBe(B);
		pane.close();
		flushSync();
		expect(pane.id).toBeNull();
		expect(ask).toHaveBeenCalledTimes(3);
	});

	it('nothing unsaved, or the record already open: nothing is asked', () => {
		const pane = stateApp();
		const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
		dirty = false;
		pane.open(A);
		flushSync();
		dirty = true;
		pane.open(A);
		pane.drill(A);
		expect(ask).not.toHaveBeenCalled();
		expect(pane.id).toBe(A);
	});

	it('the app opening what its own save just made does not ask (`ask: false`)', () => {
		const pane = stateApp();
		const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
		pane.open(A, { ask: false });
		flushSync();
		expect(pane.id).toBe(A);
		expect(ask).not.toHaveBeenCalled();
	});

	it("a path app's close that goes Back is a real navigation: the leave guard asks there, the pane does not ask twice", () => {
		const root = inRoot(() =>
			createPaneSelection('lead', {
				id: () => /\/leads\/mine\/([^/?]+)/.exec(nav.page.url.pathname)?.[1],
				path: (id) => (id ? `/leads/mine/${id}` : '/leads/mine')
			})
		);
		dispose = root.dispose;
		const pane = root.value;
		nav.page.url = new URL('http://localhost/leads/mine');
		nav.history = createFakeHistory(nav.page);
		dirty = false;
		pane.open(A);
		flushSync();
		dirty = true;
		const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
		pane.open(B); // a goto: asked here
		expect(ask).toHaveBeenCalledOnce();
		expect(nav.page.url.pathname).toBe(`/leads/mine/${A}`);
		pane.close(); // history.go(-1): beforeNavigate (type popstate) asks
		flushSync();
		expect(ask).toHaveBeenCalledOnce();
		expect(vi.mocked(window.history.go)).toHaveBeenCalledWith(-1);
	});
});

describe('listQuery', () => {
	it("is the URL's query without the params a detail pane owns", () => {
		expect(listQuery('?stage=new&tab=reminders&page=2')).toBe('?stage=new&page=2');
		expect(listQuery('?tab=reminders')).toBe('');
		expect(listQuery('')).toBe('');
	});

	it('reads the current URL by default', () => {
		nav.page.url = new URL('http://localhost/settings/roles?status=inactive&tab=members');
		expect(listQuery()).toBe('?status=inactive');
	});
});

describe('every list → detail app uses the one mechanism', () => {
	const files = (dir: string): string[] =>
		readdirSync(dir).flatMap((name) => {
			const path = join(dir, name);
			return statSync(path).isDirectory() ? files(path) : path.endsWith('.svelte') ? [path] : [];
		});

	it('an AppFrame app binds its detail to createPaneSelection, never a hand-written close', () => {
		const apps = files('src/lib/features').filter((f) =>
			/<AppFrame[\s\S]*?bind:detailOpen/.test(readFileSync(f, 'utf8'))
		);
		expect(apps.length, 'the fence reads the apps').toBeGreaterThan(5);
		const offenders = apps.filter((f) => {
			const src = readFileSync(f, 'utf8');
			// the binding is the selection's own (`selection.detailOpen`), or a getter/setter pair that closes through it
			return (
				!src.includes('createPaneSelection(') ||
				!/bind:detailOpen=\{(?:\w+\.detailOpen\}|[^}]*\w+\.close\(\)\})/.test(src)
			);
		});
		expect(offenders).toEqual([]);
	});
});
