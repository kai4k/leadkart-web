/**
 * The inbox host wires the panel's events to the three writes: opening reads an unread notice (and only for a
 * caller who may manage), dismissing and marking all read speak their result once the write lands, and a retry or
 * "show older" go to the list's query.
 */
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
const nav = vi.hoisted(() => ({ goto: vi.fn(async () => {}) }));
vi.mock('$app/navigation', () => ({ goto: nav.goto, beforeNavigate: vi.fn() }));

const h = vi.hoisted(() => ({
	items: [] as unknown[],
	state: 'ready' as string,
	fetchNextPage: vi.fn(),
	refetch: vi.fn(),
	markRead: vi.fn(),
	dismiss: vi.fn(),
	markAllRead: vi.fn(),
	onExport: vi.fn()
}));
vi.mock('#lib/features/notifications/queries.ts', () => ({
	inboxList: () => ({
		get items() {
			return h.items;
		},
		get state() {
			return h.state;
		},
		error: null,
		hasNextPage: true,
		isFetchingNextPage: false,
		sentinelRef: null,
		rootRef: null,
		query: { fetchNextPage: h.fetchNextPage, refetch: h.refetch }
	}),
	inboxMutations: () => ({
		markRead: { mutate: h.markRead },
		dismiss: { mutate: h.dismiss },
		markAllRead: { mutate: h.markAllRead }
	})
}));

import Inbox from '#lib/features/notifications/components/Inbox.svelte';
import { fakeNotification } from '../../../support/fake/vitest.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	h.state = 'ready';
	h.items = [
		// a category this build does not know has no page to open: the row is a button
		{ ...fakeNotification({ state: 'unread', title: 'Unread one' }), category: 'visit_due' },
		{ ...fakeNotification({ state: 'read', title: 'Read one' }), category: 'visit_due' }
	];
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

function render(props: { unread: number; canManage?: boolean }) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(Inbox, { target, props: { onExport: h.onExport, ...props } });
	flushSync();
}
const button = (text: string) =>
	[...target.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;
const rowButton = (title: string) =>
	[...target.querySelectorAll<HTMLElement>('li button')].find((b) =>
		b.textContent?.includes(title)
	)!;

describe('Inbox', () => {
	it('choosing an export notice hands its id to the host to download', () => {
		const id = '3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607';
		h.items = [
			{
				...fakeNotification({ state: 'read', title: 'File ready' }),
				category: 'export',
				target: { kind: 'export', id }
			}
		];
		render({ unread: 0 });
		rowButton('File ready').click();
		expect(h.onExport).toHaveBeenCalledExactlyOnceWith(id);
	});

	// owner decision 4: the member opens in Team as history state, never with their id in the URL
	it('opens a member notice in Team with the member as page state; a modified click is the browser one', async () => {
		const ID = '3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607';
		h.items = [
			{
				...fakeNotification({ state: 'unread', title: 'Signed in to another company' }),
				category: 'member_signed_in_elsewhere',
				target: { kind: 'team_member', id: ID }
			}
		];
		render({ unread: 1 });
		const link = target.querySelector<HTMLAnchorElement>('li a')!;
		expect(link.getAttribute('href')).toBe('/settings/users');
		expect(link.getAttribute('href')).not.toContain(ID);
		const plain = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
		link.dispatchEvent(plain);
		await tick();
		expect(plain.defaultPrevented).toBe(true);
		expect(nav.goto).toHaveBeenCalledWith('/settings/users', {
			state: { pane: { key: 'member', id: ID, depth: 0 } }
		});
		expect(h.markRead).toHaveBeenCalled();
		nav.goto.mockClear();
		const modified = new MouseEvent('click', {
			bubbles: true,
			cancelable: true,
			button: 0,
			ctrlKey: true
		});
		link.dispatchEvent(modified);
		expect(modified.defaultPrevented).toBe(false);
		expect(nav.goto).not.toHaveBeenCalled();
	});

	it('opening an unread notice reads it; opening a read one writes nothing', () => {
		render({ unread: 1 });
		rowButton('Read one').click();
		expect(h.markRead).not.toHaveBeenCalled();
		rowButton('Unread one').click();
		expect(h.markRead).toHaveBeenCalledWith((h.items[0] as { id: string }).id);
	});

	it('without the manage permission opening writes nothing', () => {
		render({ unread: 1, canManage: false });
		rowButton('Unread one').click();
		expect(h.markRead).not.toHaveBeenCalled();
	});

	it('says the notice was dismissed once the write lands', async () => {
		h.dismiss.mockImplementation((_id: string, o: { onSuccess: () => void }) => o.onSuccess());
		render({ unread: 1 });
		target.querySelector<HTMLButtonElement>('li button[aria-label^="Dismiss"]')!.click();
		await tick();
		await tick();
		expect(h.dismiss).toHaveBeenCalledOnce();
		expect(
			[...target.querySelectorAll('[role="status"]')].some(
				(s) => s.textContent === 'Notification dismissed'
			)
		).toBe(true);
	});

	it('says everything was read once mark all lands, and not before', async () => {
		render({ unread: 1 });
		button('Mark all read').click();
		await tick();
		const heard = () =>
			[...target.querySelectorAll('[role="status"]')].some(
				(s) => s.textContent === 'All notifications marked read'
			);
		expect(h.markAllRead).toHaveBeenCalledWith(undefined, expect.any(Object));
		expect(heard()).toBe(false);
		h.markAllRead.mock.calls[0]![1].onSuccess();
		await tick();
		await tick();
		expect(heard()).toBe(true);
	});

	it('loads the next page and retries a failed read through the list query', () => {
		render({ unread: 1 });
		button('Show older').click();
		expect(h.fetchNextPage).toHaveBeenCalledOnce();
		unmount(component!);
		target.remove();
		h.state = 'error';
		h.items = [];
		render({ unread: 0 });
		button('Try again').click();
		expect(h.refetch).toHaveBeenCalledOnce();
	});
});
