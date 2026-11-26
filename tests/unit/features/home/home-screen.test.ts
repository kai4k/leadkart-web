/**
 * Home, mounted: the greeting is the page's one h1, the cards are the ones the caller may see AND Go sent, the
 * choice between the world and the widgets only works, a link exists only for an app the caller may open, and a
 * caller with nothing to see gets one quiet line, never a locked card.
 */
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	ACCOUNTS_EXECUTIVE,
	NO_PERMISSIONS,
	OWNER,
	SALES_EXECUTIVE
} from '../../../support/go-personas.ts';
import { homeSummary } from '../../../support/home-fixtures.ts';
import type { Capabilities } from '#lib/features/auth/capabilities.ts';
import type { HomeKind, HomeSummary } from '#lib/features/home/schemas.ts';

vi.mock('$app/state', () => ({ page: { data: {}, url: new URL('http://localhost/home') } }));
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), goto: vi.fn(), invalidate: vi.fn() }));

const state = vi.hoisted(() => ({
	capabilities: null as unknown,
	summary: null as unknown,
	kinds: [] as Array<string | null>
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		get capabilities() {
			return state.capabilities;
		},
		inTenantContext: false,
		principal: { email: 'rohan.shah@shreelifecare.in' },
		can: (p: string) => (state.capabilities as Capabilities).effective_permissions.includes(p)
	}
}));
vi.mock('#lib/features/home/queries.ts', () => ({
	homeSummaryQuery: (read: () => string | null) => {
		state.kinds.push(read());
		return {
			get data() {
				return state.summary;
			},
			isPending: false,
			isError: false,
			error: null,
			refetch: () => undefined
		};
	}
}));
vi.mock('#lib/features/operator/index.ts', () => ({
	platformStatsQuery: () => ({
		data: {
			tenants_total: 12,
			tenants_active: 9,
			tenants_suspended: 1,
			persons_total: 80,
			memberships_active: 70
		},
		isPending: false,
		isError: false,
		error: null
	})
}));

import HomeScreen from '#lib/features/home/components/HomeScreen.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

async function render(caps: Capabilities, summary: HomeSummary | null) {
	state.capabilities = caps;
	state.summary = summary;
	component = mount(HomeScreen, { target });
	flushSync();
	await tick();
}

const cards = () =>
	[...target.querySelectorAll('[data-widget]')].map((e) => e.getAttribute('data-widget'));
const text = () => target.textContent?.replace(/\s+/g, ' ') ?? '';

beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
	state.kinds = [];
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

describe('Home for the owner', () => {
	it('has one h1, the greeting by name, and asks for the owner summary', async () => {
		await render(OWNER, homeSummary('owner'));
		const h1 = target.querySelectorAll('h1');
		expect(h1).toHaveLength(1);
		expect(h1[0]!.textContent).toMatch(/Good (morning|afternoon|evening), Rohan|Hello, Rohan/);
		expect(state.kinds).toContain('owner');
		expect(text()).toContain('Shree Lifecare');
	});

	it('draws the campus, Today and the rest in the reference order', async () => {
		await render(OWNER, homeSummary('owner'));
		expect(cards()).toEqual([
			'campus',
			'today',
			'sales_target',
			'payments_age',
			'approvals',
			'top_products',
			'team_performance',
			'orders_month',
			'recent_activity'
		]);
	});

	it('names every card with its own h2 and draws the campus with a pin per station', async () => {
		await render(OWNER, homeSummary('owner'));
		const titles = [...target.querySelectorAll('[data-widget] h2')].map((h) => h.textContent);
		expect(titles).toContain('Campus');
		expect(titles).toContain('Sales against target');
		expect(target.querySelectorAll('.pin')).toHaveLength(6);
		expect(target.querySelector('svg[role="img"]')).not.toBeNull();
	});

	it('opens the payments card on the campus, and a pin toggles its station card', async () => {
		await render(OWNER, homeSummary('owner'));
		const peek = target.querySelector('.peek');
		expect(peek?.textContent).toContain('Samarth Agencies');
		const dispatch = [...target.querySelectorAll<HTMLButtonElement>('.pin')].find((b) =>
			b.getAttribute('aria-label')?.startsWith('Dispatch')
		)!;
		dispatch.click();
		flushSync();
		expect(target.querySelector('.peek')?.textContent).toContain('Mahalaxmi Medical');
		expect(target.querySelector('.peek')?.textContent).toContain('Pickup at');
		dispatch.click();
		flushSync();
		expect(target.querySelector('.peek')).toBeNull();
	});

	it('gives each pin a full accessible name: the station, its number and what needs attention', async () => {
		await render(OWNER, homeSummary('owner'));
		const names = [...target.querySelectorAll('.pin')].map((b) => b.getAttribute('aria-label'));
		expect(names).toContain('Orders, 11 to invoice, 3 over 24 h');
		expect(names).toContain('Payments, 3 customers owe, 3 overdue');
	});

	it('switches to widgets only: the campus goes and Today is no longer tall', async () => {
		await render(OWNER, homeSummary('owner'));
		const widgets = [
			...target.querySelectorAll<HTMLButtonElement>('[data-testid="home-view"] button')
		].find((b) => b.textContent?.includes('Widgets only'))!;
		widgets.click();
		flushSync();
		await tick();
		expect(cards()).not.toContain('campus');
		expect(cards()[0]).toBe('today');
		expect(target.querySelector('[data-widget="today"]')?.className).not.toContain('row-span-2');
	});

	it('links a row only to an app the caller may open', async () => {
		await render(OWNER, homeSummary('owner'));
		const today = target.querySelector('[data-widget="today"]')!;
		// Leads, Orders and Stock are apps the owner may open; Payments and Dispatch have no page yet
		const hrefs = [...today.querySelectorAll('a')].map((a) => a.getAttribute('href'));
		expect(hrefs).toContain('/leads');
		expect(hrefs).toContain('/orders');
		expect(hrefs).toContain('/inventory');
		expect(hrefs.every((h) => h !== null && h.startsWith('/'))).toBe(true);
	});
});

describe('Home for the other roles', () => {
	it('gives a sales executive the route, the next visit, follow-ups, target and orders', async () => {
		await render(SALES_EXECUTIVE, homeSummary('rep'));
		expect(state.kinds).toContain('rep');
		expect(cards()).toEqual(['route', 'next_visit', 'follow_ups', 'target', 'my_orders']);
		// the route is also a list in words, with the next stop marked
		expect(
			target.querySelector('[data-widget="route"] li[aria-current="step"]')?.textContent
		).toContain('Dr. Mehta Clinic');
	});

	it('gives accounts its four cards and no choice of view (it has no world)', async () => {
		await render(ACCOUNTS_EXECUTIVE, homeSummary('accounts'));
		expect(cards()).toEqual([
			'payments_age',
			'collections',
			'today',
			'invoices_to_raise',
			'payment_reminders'
		]);
		expect(target.querySelector('[data-testid="home-view"]')).toBeNull();
	});

	it('draws no card Go left out, and never a locked placeholder', async () => {
		await render(SALES_EXECUTIVE, homeSummary('rep', ['target', 'my_orders']));
		expect(cards()).toEqual(['route', 'next_visit', 'follow_ups']);
		expect(text()).not.toMatch(/locked|upgrade|no access/i);
	});

	it('says so, once, when there is nothing for the caller to see', async () => {
		await render(NO_PERMISSIONS, homeSummary('office'));
		expect(cards()).toEqual([]);
		expect(text()).toContain('Nothing to show yet');
	});
});

describe('Home for LeadKart staff', () => {
	it('shows the company counts as tiles and never asks for a role summary', async () => {
		const staff = { ...OWNER, is_platform: true, effective_permissions: ['platform.tenants.view'] };
		await render(staff as Capabilities, null);
		expect(state.kinds.every((k) => k === null)).toBe(true);
		expect(text()).toContain('Companies');
		expect(text()).toContain('12');
		expect(target.querySelector('[data-widget]')).toBeNull();
	});
});

describe('the kinds a role Home asks for', () => {
	it.each([
		['owner', OWNER],
		['rep', SALES_EXECUTIVE],
		['accounts', ACCOUNTS_EXECUTIVE]
	] as Array<[HomeKind, Capabilities]>)('%s', async (kind, caps) => {
		await render(caps, homeSummary(kind));
		expect(state.kinds).toContain(kind);
	});
});
