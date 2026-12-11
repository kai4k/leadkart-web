/**
 * The Companies app: the companies Go lists, narrowed by status and by the text typed; a picked company opens
 * beside the list (page state, never the URL) with the entry as its one primary action.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	items: [] as unknown[],
	held: [] as string[],
	started: [] as unknown[],
	asked: [] as Array<{ status?: string; q?: string }>,
	counts: undefined as { active: number; suspended: number; pending: number } | undefined,
	/** what the leave guard answers (unsaved input in the open company: "stay" declines a pick) */
	leave: true
}));

vi.mock('#lib/hooks/use-leave-guard.svelte.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	confirmLeave: () => h.leave
}));

vi.mock('#lib/features/operator/tenants/queries.ts', () => ({
	// the chips read the list's first page: there is no counts query to ask (RW4-M1)
	companiesList: (getParams: () => { status?: string; q?: string }) => ({
		query: {},
		get meta() {
			return h.counts;
		},
		sentinelRef: null,
		rootRef: null,
		get items() {
			// the page reads the list on every change: the params it asks with are the latest
			h.asked.push(getParams());
			return h.items;
		},
		get state() {
			return h.items.length === 0 ? 'empty' : 'ready';
		},
		error: null,
		isFetching: false,
		isFetchingNextPage: false,
		hasNextPage: false,
		truncated: false
	})
}));
vi.mock('#lib/features/auth/index.ts', async () => {
	const { P } = await import('#lib/features/auth/permissions.ts');
	return {
		P,
		session: {
			can: (p: string) => h.held.includes(p),
			capabilities: { tenant_slug: 'platform' }
		}
	};
});
vi.mock('#lib/features/operator/scope/index.ts', () => ({
	createEnterScope: () => ({
		dialog: { open: false },
		entering: null,
		start: (...args: unknown[]) => {
			h.started.push(args);
			return true;
		}
	})
}));
vi.mock('#lib/features/operator/scope/app.ts', async () => ({
	EnterScopeDialog: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/operator/tenants/components/CreateTenantDrawer.svelte', async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/operator/impersonation/app.ts', async () => ({
	ImpersonateModal: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/operator/impersonation/stores/impersonation.svelte.ts', () => ({
	impersonation: { active: null, status: 'idle' }
}));
const nav = vi.hoisted(() => ({
	page: undefined as unknown as TestPage,
	history: undefined as unknown as FakeHistory
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	nav.page = createReactiveUrlPage(new URL('http://localhost/operator/tenants'));
	return { page: nav.page };
});
vi.mock('$app/navigation', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goto: (to: string, opts?: { state?: App.PageState; replace?: boolean }) =>
		nav.history.goto(to, opts)
}));
import { createFakeHistory, type FakeHistory, type TestPage } from '../helpers/fake-history.ts';

import { createListSearch } from '#lib/hooks/use-list-search.svelte.ts';
import { P } from '#lib/features/auth/permissions.ts';
import CompaniesApp from '#lib/features/operator/tenants/components/CompaniesApp.svelte';
import { fakeTenant } from '../../support/fake/vitest.ts';

const company = (slug: string, name: string, status: string, legal = `${name} Pvt Ltd`) =>
	fakeTenant(
		{
			id: `00000000-0000-4000-8000-${String(slug.length).padStart(12, '0')}`,
			slug,
			display_name: name,
			legal_name: legal,
			status: status as never
		},
		{ include: [] }
	);

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let search = createListSearch();

function open(query = '') {
	if (component) unmount(component);
	nav.page.url = new URL(`http://localhost/operator/tenants${query}`);
	nav.page.state = {};
	nav.history?.restore();
	nav.history = createFakeHistory(nav.page);
	search = createListSearch();
	component = mount(CompaniesApp, { target, props: { search } });
	flushSync();
}
const names = () =>
	[...document.querySelectorAll('[data-slot="list-row"] [data-part="title"]')].map((e) =>
		e.textContent?.trim()
	);
const row = (name: string) =>
	[...document.querySelectorAll<HTMLElement>('[data-slot="list-row"] button')].find((b) =>
		b.textContent?.includes(name)
	)!;

beforeEach(() => {
	h.items = [
		company('platform', 'LeadKart Platform', 'active'),
		company('sunrise', 'Sunrise Pharma', 'active', 'Sunrise Pharmaceuticals Pvt Ltd'),
		company('ganga', 'Ganga Remedies', 'suspended')
	];
	h.held = [];
	h.started = [];
	h.asked = [];
	h.counts = undefined;
	h.leave = true;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

describe('CompaniesApp', () => {
	it('lists the companies with their lifecycle status; the platform company is marked', () => {
		open();
		expect(names()).toEqual(['LeadKart Platform', 'Sunrise Pharma', 'Ganga Remedies']);
		expect(row('LeadKart Platform').textContent).toContain('Platform');
		expect(row('Ganga Remedies').textContent).toContain('Suspended');
	});

	it('shows the counts Go sends of each status on the chips, whatever the filters', () => {
		h.counts = { active: 40, suspended: 3, pending: 1 };
		open();
		const chips = [
			...document.querySelectorAll(
				'[role="group"][aria-label="Filter companies by lifecycle status"] button'
			)
		].map((b) => b.textContent?.replace(/\s+/g, ' ').trim());
		expect(chips).toEqual(['All', 'Active 40', 'Suspended 3', 'Pending 1']);
	});

	it("a status in the URL is Go's `status`; a bogus one asks for the whole list", () => {
		open('?status=suspended');
		expect(h.asked.at(-1)).toEqual({ status: 'suspended', q: undefined });
		open('?status=bogus');
		expect(h.asked.at(-1)).toEqual({ status: undefined, q: undefined });
	});

	it("the search is Go's `q` from two characters; what Go answered is shown as it came", () => {
		open();
		search.value = 'p';
		flushSync();
		expect(h.asked.at(-1)?.q).toBeUndefined();
		search.value = ' pharmaceuticals ';
		flushSync();
		expect(h.asked.at(-1)?.q).toBe('pharmaceuticals');
		expect(names()).toHaveLength(h.items.length);
	});

	it('a picked company opens beside the list and the URL never names it', () => {
		open();
		expect(document.querySelector('[data-testid="company-detail"]')).toBeNull();
		row('Sunrise Pharma').click();
		flushSync();
		expect(document.querySelector('[data-testid="company-detail"]')).not.toBeNull();
		expect(nav.page.url.search).toBe('');
		expect(nav.page.url.pathname).toBe('/operator/tenants');
	});

	it('a picked company is a history entry: Back closes it, Forward opens it again (RW3-I1)', () => {
		open();
		row('Sunrise Pharma').click();
		flushSync();
		expect(nav.history.length).toBe(2);
		nav.history.back();
		flushSync();
		expect(document.querySelector('[data-testid="company-detail"]')).toBeNull();
		nav.history.forward();
		flushSync();
		expect(document.querySelector('[data-testid="company-detail"]')?.textContent).toContain(
			'Sunrise Pharma'
		);
	});

	it('the picked company stays open when a search or a filter leaves it out of the list (RW3-M14)', () => {
		open();
		row('Sunrise Pharma').click();
		flushSync();
		h.items = [company('ganga', 'Ganga Remedies', 'suspended')];
		search.value = 'ganga';
		flushSync();
		expect(names()).toEqual(['Ganga Remedies']);
		expect(document.querySelector('[data-testid="company-detail"]')?.textContent).toContain(
			'Sunrise Pharma'
		);
	});

	it('a pick the leave guard declines keeps the open company, even one the list has left out (final review M-11)', () => {
		open();
		row('Sunrise Pharma').click();
		flushSync();
		h.items = [company('ganga', 'Ganga Remedies', 'suspended')];
		search.value = 'ganga';
		flushSync();
		h.leave = false;
		row('Ganga Remedies').click();
		flushSync();
		expect(document.querySelector('[data-testid="company-detail"]')?.textContent).toContain(
			'Sunrise Pharma'
		);
	});

	it('an entry whose company the loaded list lacks still opens the pane, says so, and the next pick pushes (FA-M9)', () => {
		open();
		// Back/Forward (or a palette link) to a company the list no longer holds and no row remembers
		nav.page.state = {
			pane: { key: 'company', id: 'gone-company', depth: 1, rooted: true, list: '' }
		};
		flushSync();
		expect(document.body.textContent).toContain('This company is not in the list');
		expect(document.querySelector('[data-testid="company-detail"]')).toBeNull();
		const before = nav.history.length;
		row('Sunrise Pharma').click();
		flushSync();
		expect(document.querySelector('[data-testid="company-detail"]')?.textContent).toContain(
			'Sunrise Pharma'
		);
		// the pane was already open: the pick swaps the entry in place rather than adding one
		expect(nav.history.length).toBe(before);
	});

	it('"Open company" is the entry: it asks the scope entry for that company', () => {
		open();
		row('Sunrise Pharma').click();
		flushSync();
		const openBtn = [...document.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Open company'
		)!;
		openBtn.click();
		expect(h.started).toHaveLength(1);
		expect((h.started[0] as [{ slug: string }])[0].slug).toBe('sunrise');
	});

	it('offers the lifecycle only to a caller who may suspend or activate, never for the platform company', () => {
		h.held = [P.identityTenantsSuspend];
		open();
		row('Sunrise Pharma').click();
		flushSync();
		expect(document.body.textContent).toContain('Manage lifecycle');
		row('LeadKart Platform').click();
		flushSync();
		expect(document.body.textContent).not.toContain('Manage lifecycle');
	});

	it('offers Register tenant only to a caller who may create one', () => {
		open();
		expect(document.body.textContent).not.toContain('Register tenant');
		h.held = [P.platformTenantsCreate];
		open();
		expect(document.body.textContent).toContain('Register tenant');
	});
});
