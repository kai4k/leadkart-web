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
	OFFICE_EXECUTIVE,
	OWNER,
	SALES_EXECUTIVE
} from '../../../support/go-personas.ts';
import { homeSummary } from '../../../support/home-fixtures.ts';
import { AuthError, ServerError } from '#lib/api/api-errors.ts';
import type { Capabilities } from '#lib/features/auth/capabilities.ts';
import { P } from '#lib/features/auth/permissions.ts';
import type { HomeKind, HomeSummary } from '#lib/features/home/schemas.ts';
import { HOME_LIST_ROWS } from '#lib/features/home/list-rows.ts';

vi.mock('$app/state', () => ({ page: { data: {}, url: new URL('http://localhost/home') } }));
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), goto: vi.fn(), invalidate: vi.fn() }));

const PURCHASE = vi.hoisted(() => ({
	data: {
		orders_awaiting: 9,
		orders_late: 2,
		orders_due_today: 1,
		receipts_to_bill: 4,
		bills_held: 1,
		materials_below_reorder: 0
	}
}));
const state = vi.hoisted(() => ({
	capabilities: null as unknown,
	summary: null as unknown,
	error: null as unknown,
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
// the day card's Start / End writes through a QueryClient this mount has none of
vi.mock('#lib/features/attendance/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	dayStampMutation: () => ({ isPending: false, mutate: vi.fn() })
}));
// the rep's reminders are Home's own read (`?responsible=me`), not the summary's
const reminderReads = vi.hoisted(() => [] as unknown[][]);
vi.mock('#lib/features/home/queries.ts', async () => {
	const { REP_REMINDERS: reminders } = await import('../../../support/home-fixtures.ts');
	return {
		myRemindersQuery: (...args: unknown[]) => {
			reminderReads.push(args);
			return { data: reminders, isPending: false, isError: false, error: null };
		},
		// the Purchase card reads Go's purchase summary itself (not the Home summary)
		purchaseSummaryQuery: () => ({
			data: PURCHASE.data,
			isPending: false,
			isError: false,
			error: null
		}),
		homeSummaryQuery: (read: () => string | null) => {
			state.kinds.push(read());
			return {
				get data() {
					return state.summary ?? undefined;
				},
				isPending: false,
				get isError() {
					return state.error !== null;
				},
				get error() {
					return state.error;
				},
				refetch: () => undefined
			};
		}
	};
});

// a hoisted mock imports the generator itself; its record is pinned by an explicit seed (no test is running yet)
vi.mock('#lib/features/operator/index.ts', async () => {
	const { fakePlatformStats } = await import('../../../support/fake/index.ts');
	// the company count the staff Home's tile shows (asserted below)
	const data = fakePlatformStats(
		{ tenants_total: 12, tenants_active: 11, tenants_suspended: 1 },
		{ seed: 'home-screen:platform-stats' }
	);
	return {
		platformStatsQuery: () => ({ data, isPending: false, isError: false, error: null })
	};
});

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
	state.error = null;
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
			'workday',
			'approvals',
			'payments_age',
			'sales_target',
			'orders_month',
			'purchase',
			'data_completeness',
			'top_products',
			'team_performance',
			'recent_activity'
		]);
	});

	it('names every card with its own h2 and draws the campus with a pin per station', async () => {
		await render(OWNER, homeSummary('owner'));
		const titles = [...target.querySelectorAll('[data-widget] h2')].map((h) => h.textContent);
		expect(titles).toContain('Campus');
		expect(titles).toContain('Sales against target');
		expect(titles).toContain('Purchase');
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
		expect(target.querySelector('.peek')?.textContent).not.toContain('Pickup at');
		dispatch.click();
		flushSync();
		expect(target.querySelector('.peek')).toBeNull();
	});

	// WCAG 2.5.3 (axe label-content-name-mismatch): the name reads the pin's visible words in their order (station,
	// figure, chip); what the figure means rides in parentheses between them
	it('gives each pin a full accessible name: the station, its number and what needs attention', async () => {
		await render(OWNER, homeSummary('owner'));
		const names = [...target.querySelectorAll('.pin')].map((b) => b.getAttribute('aria-label'));
		expect(names).toContain('Leads, 12 (calls today)');
		expect(names).toContain('Orders, 11 (to invoice), 3 over 24 h');
		expect(names).toContain('Payments, ₹6.2L (3 customers owe), 3 overdue');
	});

	it('switches to widgets only: the campus goes and the cards keep their order', async () => {
		await render(OWNER, homeSummary('owner'));
		const widgets = [
			...target.querySelectorAll<HTMLButtonElement>('[data-testid="home-view"] button')
		].find((b) => b.textContent?.includes('Widgets only'))!;
		widgets.click();
		flushSync();
		await tick();
		expect(cards()).not.toContain('campus');
		expect(cards()[0]).toBe('today');
	});

	it('stands the cards in lanes beside and under the world, and marks the first-screen cards', async () => {
		await render(OWNER, homeSummary('owner'));
		const lane = (name: string) =>
			[...target.querySelectorAll(`[data-lane="${name}"] [data-widget]`)].map((e) =>
				e.getAttribute('data-widget')
			);
		expect(lane('world')).toEqual(['campus']);
		expect(lane('0')).toEqual(['today', 'workday', 'approvals']);
		expect(lane('1')).toEqual(['payments_age', 'sales_target', 'orders_month']);
		expect(lane('2')).toEqual(['purchase', 'data_completeness', 'top_products']);
		expect(lane('3')).toEqual(['team_performance', 'recent_activity']);
		const first = [...target.querySelectorAll('[data-first-screen]')].map((e) =>
			e.getAttribute('data-widget')
		);
		expect(first).toEqual(['campus', 'today', 'payments_age']);
	});

	it('keeps every pin clear of the station card: the card is laid beside or under the drawing, never over it', async () => {
		await render(OWNER, homeSummary('owner'));
		const stage = target.querySelector('.campus-stage')!;
		const map = stage.querySelector('.campus-map')!;
		const peek = stage.querySelector('.peek')!;
		// the card is a sibling of the drawing's area in the stage's flow, not a layer inside the drawing
		expect(map.contains(peek)).toBe(false);
		expect(peek.parentElement).toBe(stage);
		expect(map.closest('.campus-area')?.parentElement).toBe(stage);
	});

	it('links a row only to an app the caller may open', async () => {
		await render(OWNER, homeSummary('owner'));
		const today = target.querySelector('[data-widget="today"]')!;
		// Go's first five owner kinds: Orders, then four sets of the Payments app (the overdue invoices, the cheques to
		// deposit, the bounced ones for the notices and the open bounces), all open to the owner
		const hrefs = [...today.querySelectorAll('a')].map((a) => a.getAttribute('href'));
		expect(hrefs).toContain('/orders');
		// (the shared stub of `resolve` keeps the route template)
		expect(hrefs.filter((h) => h?.includes('/payments/'))).toHaveLength(4);
		expect(hrefs).toHaveLength(5);
		// the other six kinds are counted under the rows
		expect(today.textContent).toContain('6 more to do');
		expect(hrefs.every((h) => h !== null && h.startsWith('/'))).toBe(true);
	});

	it('gives every "View all" on the Home its own accessible name, starting with what it shows (RR2-M7)', async () => {
		// the rep's Home: follow-ups and reminders both lead to Leads, my orders to Orders
		await render(SALES_EXECUTIVE, homeSummary('rep'));
		const viewAll = [...target.querySelectorAll('a')].filter((a) =>
			a.textContent?.trim().startsWith('View all')
		);
		expect(viewAll.length).toBe(3);
		const names = viewAll.map((a) => a.getAttribute('aria-label') ?? '');
		expect(new Set(names).size).toBe(names.length);
		viewAll.forEach((a, i) => expect(names[i]!.startsWith(a.textContent!.trim())).toBe(true));
	});
});

describe('Home for the other roles', () => {
	it('gives a sales executive the next visit, follow-ups, reminders, their target and orders, and no route', async () => {
		await render(SALES_EXECUTIVE, homeSummary('rep'));
		expect(state.kinds).toContain('rep');
		expect(cards()).toEqual([
			'next_visit',
			'workday',
			'today',
			'my_reminders',
			'follow_ups',
			'target',
			'my_orders'
		]);
		expect(target.querySelector('[data-widget="route"]')).toBeNull();
		expect(target.querySelector('[data-widget="target"] h2')?.textContent).toBe('My target');
		// no world card behind it, so no World / Widgets switch that changes nothing
		expect(target.querySelector('[data-testid="home-view"]')).toBeNull();
	});

	it('draws the packing count without a "Nothing to pack" line under it', async () => {
		await render(OFFICE_EXECUTIVE, homeSummary('office'));
		const packing = target.querySelector('[data-widget="packing_progress"]')!;
		expect(packing.textContent).toContain('9 of 16');
		expect(packing.textContent).not.toContain('Nothing to pack');
	});

	it('gives accounts its cards, the cheque register and the supplier side among them, and no choice of view (it has no world)', async () => {
		await render(ACCOUNTS_EXECUTIVE, homeSummary('accounts'));
		expect(cards()).toEqual([
			'payments_age',
			'cheques',
			'payment_reminders',
			'workday',
			'today',
			'collections',
			'invoices_to_raise',
			'purchase'
		]);
		expect(target.querySelector('[data-testid="home-view"]')).toBeNull();
	});

	it('draws no card Go left out, and never a locked placeholder', async () => {
		await render(SALES_EXECUTIVE, homeSummary('rep', ['my_orders']));
		expect(cards()).toEqual([
			'next_visit',
			'workday',
			'today',
			'my_reminders',
			'follow_ups',
			'target'
		]);
		expect(text()).not.toMatch(/locked|upgrade|no access/i);
	});

	it('lists the rep’s own reminders (the leads read), each opening its lead', async () => {
		await render(SALES_EXECUTIVE, homeSummary('rep'));
		const card = target.querySelector('[data-widget="my_reminders"]')!;
		expect(card.querySelector('h2')?.textContent).toBe('My reminders');
		expect(card.textContent).toContain('Callback · Confirm the Azee 250 order');
		// Go is asked for the rows the card draws (RR2-M3), and its answer carries no total: the card counts nothing
		expect(reminderReads.at(-1)).toEqual([HOME_LIST_ROWS]);
		expect(card.textContent).not.toMatch(/\d+\+? open/);
		const links = [...card.querySelectorAll('a')].map((a) => a.getAttribute('href'));
		expect(links[0]).toMatch(/^\/leads\/6f1d0a52-6a56-4c43-9b56-1b8a54f1c3aa$/);
	});

	it('says so, once, when Go sent no widget (a member who may see none)', async () => {
		await render(NO_PERMISSIONS, { ...homeSummary('office'), widgets: {} });
		expect(cards()).toEqual([]);
		expect(text().match(/Nothing to show yet/g)).toHaveLength(1);
		expect(target.querySelectorAll('h1')).toHaveLength(1);
		expect(target.querySelector('[role="alert"]')).toBeNull();
	});

	it('draws a card Go sent even when the web would not have guessed the permission', async () => {
		const dispatchOnly = { ...NO_PERMISSIONS, effective_permissions: [P.dispatchRead] };
		await render(
			dispatchOnly as Capabilities,
			homeSummary('office', ['today', 'packing_progress'])
		);
		expect(cards()).toEqual(['campus', 'on_the_road', 'workday', 'stock_alerts']);
	});

	it('a 403 is no longer a quiet empty Home: Go answers 200 with no widgets, so a refusal is said as one', async () => {
		state.error = new AuthError(403);
		await render(NO_PERMISSIONS, null);
		expect(text()).not.toContain('Nothing to show yet');
		expect(text()).toMatch(/permission/i);
	});

	it('still shows a real failure (5xx) as one, with a retry', async () => {
		state.error = new ServerError(500, null);
		await render(NO_PERMISSIONS, null);
		expect(text()).not.toContain('Nothing to show yet');
		expect(text()).toMatch(/Try again/);
	});
});

describe('Home for LeadKart staff', () => {
	it('shows the company counts as tiles and never asks for a role summary', async () => {
		const staff = { ...OWNER, is_platform: true, effective_permissions: ['platform.tenants.view'] };
		await render(staff as Capabilities, null);
		expect(state.kinds.every((k) => k === null)).toBe(true);
		// the staff Home is loaded on its own (a lazy import), so its tiles arrive a moment after the greeting
		await vi.waitFor(() => expect(text()).toContain('Companies'));
		expect(text()).toContain('12');
		expect(target.querySelector('[data-widget]')).toBeNull();
	});

	it('gives a staff member who may not read the company counts the empty Home, not a bare greeting', async () => {
		const staff = { ...OWNER, is_platform: true, effective_permissions: [] };
		await render(staff as Capabilities, null);
		await vi.waitFor(() => expect(text()).toContain('Nothing to show yet'));
		expect(text()).not.toContain('Companies');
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
