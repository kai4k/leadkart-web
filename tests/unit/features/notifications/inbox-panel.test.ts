/**
 * The inbox body: a heading per business day, unread rows said in words, every row a link or a button, and every
 * action handed to the host.
 */
import { flushSync, mount, tick, unmount, type ComponentProps } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// the link goes where the notice's record is: `resolve` fills the route as Kit does
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import InboxPanel from '#lib/features/notifications/components/InboxPanel.svelte';
import { groupByDay } from '#lib/features/notifications/view-models.ts';
import { UserPlus } from '#lib/icons/index.ts';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';
import { fakeNotification } from '../../../support/fake/vitest.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

const NOW = new Date('2026-11-30T04:30:00Z');
const LEAD = '3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607';

// built inside a test: the fake's seed is the running test's title
const sampleGroups = () =>
	groupByDay(
		[
			fakeNotification({
				category: 'lead_assigned',
				title: 'A new lead was assigned to you',
				state: 'unread',
				created_at: '2026-11-30T03:00:00Z',
				target: { kind: 'lead', id: LEAD }
			}),
			fakeNotification({
				category: 'work_item_overdue',
				title: 'A task is overdue',
				state: 'read',
				read_at: '2026-11-29T10:00:00Z',
				created_at: '2026-11-29T05:00:00Z',
				target: undefined
			})
		],
		NOW
	);

function render(props: Partial<ComponentProps<typeof InboxPanel>> = {}) {
	const handlers = {
		onOpen: vi.fn(),
		onDismiss: vi.fn(),
		onMarkAllRead: vi.fn(),
		onMore: vi.fn(),
		onRetry: vi.fn()
	};
	component = mount(InboxPanel, {
		target,
		// by descriptor: a test's getter and setter stay live (a spread would read them once)
		props: Object.defineProperties(
			{ groups: sampleGroups(), phase: 'ready' as const, unread: 1, ...handlers },
			Object.getOwnPropertyDescriptors(props)
		)
	});
	flushSync();
	return handlers;
}

describe('the inbox panel', () => {
	it('names itself and puts each business day under its own heading', () => {
		render();
		expect(target.querySelector('h2')?.textContent).toBe('Notifications');
		expect([...target.querySelectorAll('h3')].map((h) => h.textContent?.trim())).toEqual([
			'Today',
			'Yesterday'
		]);
		expect(target.querySelectorAll('li')).toHaveLength(2);
	});

	it('says which notice is unread in words, and names what Dismiss dismisses', () => {
		render();
		const [first, second] = [...target.querySelectorAll('li')];
		expect(first!.textContent).toContain('Unread: A new lead was assigned to you');
		expect(second!.textContent).not.toContain('Unread');
		expect(first!.querySelector('button[aria-label]')?.getAttribute('aria-label')).toBe(
			'Dismiss: A new lead was assigned to you'
		);
	});

	it('hands what the person did to the host', async () => {
		const h = render();
		// a notice with a page is a link; one without is a button; both read the notice when opened
		const link = target.querySelector<HTMLAnchorElement>('li a')!;
		expect(link.getAttribute('href')).toBe(`/leads/${LEAD}`);
		link.addEventListener('click', (e) => e.preventDefault());
		link.click();
		expect(h.onOpen).toHaveBeenCalledWith(
			expect.objectContaining({ title: expect.any(String) }),
			expect.any(MouseEvent)
		);
		const buttons = [...target.querySelectorAll<HTMLButtonElement>('li > div > button')];
		expect(buttons.length).toBeGreaterThan(0);

		target.querySelector<HTMLButtonElement>('li button[aria-label^="Dismiss"]')!.click();
		expect(h.onDismiss).toHaveBeenCalledTimes(1);
		[...target.querySelectorAll('button')]
			.find((b) => b.textContent?.includes('Mark all read'))!
			.click();
		expect(h.onMarkAllRead).toHaveBeenCalledTimes(1);
		await tick();
	});

	it('offers Mark all read only while something is unread', () => {
		render({ unread: 0 });
		const button = [...target.querySelectorAll('button')].find((b) =>
			b.textContent?.includes('Mark all read')
		)!;
		expect(button.disabled).toBe(true);
	});

	it('loads older ones by a button as well as by scrolling', () => {
		const h = render({ hasMore: true });
		[...target.querySelectorAll('button')]
			.find((b) => b.textContent?.includes('Show older'))!
			.click();
		expect(h.onMore).toHaveBeenCalledTimes(1);
	});

	it('says a kind filter covers only the notices loaded, while older ones are not', () => {
		const note = 'Only the notices loaded so far are filtered';
		render({ hasMore: true });
		expect(target.textContent).not.toContain(note);
		[...target.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Work')!.click();
		flushSync();
		expect(target.textContent).toContain(note);
	});

	it('says an empty inbox is empty, and a loading one is loading', () => {
		render({ groups: [], phase: 'empty', unread: 0 });
		expect(target.textContent).toContain("You're all caught up");
		unmount(component!);
		component = undefined;
		render({ groups: [], phase: 'pending', unread: 0 });
		expect(target.textContent).toContain('Loading notifications');
	});

	it('shows a failed read with a way to try again', () => {
		const h = render({ groups: [], phase: 'error', error: 'The server is busy', unread: 0 });
		expect(target.textContent).toContain("Couldn't load your notifications");
		[...target.querySelectorAll('button')]
			.find((b) => b.textContent?.includes('Try again'))!
			.click();
		expect(h.onRetry).toHaveBeenCalledTimes(1);
	});

	it('without the manage permission there is no Dismiss and no Mark all read (INB-I4)', () => {
		render({ canManage: false });
		expect(target.querySelector('li button[aria-label^="Dismiss"]')).toBeNull();
		expect(
			[...target.querySelectorAll('button')].some((b) => b.textContent?.includes('Mark all read'))
		).toBe(false);
		// the rows still open
		expect(target.querySelectorAll('li')).toHaveLength(2);
	});

	it('two panels on one page do not share an id (INB-M7)', () => {
		render();
		const second = mount(InboxPanel, {
			target,
			props: {
				groups: sampleGroups(),
				phase: 'ready',
				unread: 1,
				onOpen: vi.fn(),
				onDismiss: vi.fn(),
				onMarkAllRead: vi.fn()
			}
		});
		flushSync();
		const ids = [...target.querySelectorAll('[id]')].map((e) => e.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const section of target.querySelectorAll('section[aria-labelledby]')) {
			expect(
				target.querySelectorAll(`[id="${section.getAttribute('aria-labelledby')}"]`)
			).toHaveLength(1);
		}
		unmount(second);
	});

	it('says what the last action did, politely', () => {
		render({ status: 'Notification dismissed' });
		expect(
			[...target.querySelectorAll('[role="status"]')].some(
				(s) => s.textContent === 'Notification dismissed'
			)
		).toBe(true);
	});

	it('a notice of a category this build does not know still reads, with no link', () => {
		const odd = groupByDay(
			[{ ...fakeNotification({ state: 'read' }), category: 'visit_due' }],
			NOW
		);
		render({ groups: odd, unread: 0 });
		expect(target.querySelector('li a')).toBeNull();
		expect(target.querySelectorAll('li')).toHaveLength(1);
		expect(UserPlus).toBeDefined();
	});

	const chip = (name: string) =>
		[
			...target.querySelectorAll<HTMLButtonElement>(
				'[aria-label="Filter notifications by kind"] button'
			)
		].find((b) => b.textContent?.trim() === name)!;

	it('category chips filter the loaded notices', () => {
		render();
		expect(chip('All')).toBeDefined();
		// only the kinds that are loaded are offered
		expect(chip('Money')).toBeUndefined();
		chip('Work').click();
		flushSync();
		expect(target.querySelectorAll('li')).toHaveLength(1);
		expect(target.querySelector('li')?.textContent).toContain('A task is overdue');
		// a day with no notice of that kind has no heading
		expect([...target.querySelectorAll('h3')].map((h) => h.textContent?.trim())).toEqual([
			'Yesterday'
		]);
		chip('All').click();
		flushSync();
		expect(target.querySelectorAll('li')).toHaveLength(2);
	});

	it('offers no chips when every loaded notice is one kind', () => {
		render({ groups: sampleGroups().slice(0, 1) });
		expect(target.querySelector('[aria-label="Filter notifications by kind"]')).toBeNull();
	});

	it('loads no older ones by scrolling while a kind is chosen, only by the button', async () => {
		// the host watches this element to load more as it scrolls into view
		let sentinel: HTMLElement | null = null;
		render({
			hasMore: true,
			get sentinelRef() {
				return sentinel;
			},
			set sentinelRef(el) {
				sentinel = el;
			}
		});
		await tick();
		expect(sentinel).not.toBeNull();
		chip('Work').click();
		flushSync();
		await tick();
		expect(sentinel).toBeNull();
		expect(target.textContent).toContain('Show older');
		chip('All').click();
		flushSync();
		await tick();
		expect(sentinel).not.toBeNull();
	});

	it('announces that no loaded notice is of the chosen kind', () => {
		const groups = sampleGroups();
		const props = reactiveProps({ groups });
		render({
			get groups() {
				return props.groups;
			}
		});
		const said = () =>
			[...target.querySelectorAll('[role="status"]')].map((s) => s.textContent?.trim()).join('');
		chip('Work').click();
		flushSync();
		expect(said()).toBe('');
		props.groups = groups.slice(0, 1);
		flushSync();
		expect(said()).toBe('No notices of this kind');
	});
});
