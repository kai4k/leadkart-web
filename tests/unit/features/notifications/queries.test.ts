/**
 * The inbox's writes project their (deterministic) result into the pages already loaded and re-read only the badge:
 * the list is marked stale, never re-read page by page (INB-I2).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';

const state = vi.hoisted(() => ({
	qc: undefined as unknown,
	all: [] as Array<Record<string, (...a: never[]) => Promise<unknown>>>
}));
vi.mock('#lib/components/ui/index.ts', () => ({ toast: { success: vi.fn(), warning: vi.fn() } }));
vi.mock('@tanstack/svelte-query', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useQueryClient: () => state.qc,
	createMutation: (fn: () => Record<string, (...a: never[]) => Promise<unknown>>) => {
		state.all.push(fn());
		return {};
	}
}));
vi.mock('#lib/features/notifications/api.ts', () => ({
	markNotificationRead: vi.fn(),
	markAllNotificationsRead: vi.fn(),
	dismissNotification: vi.fn(),
	listNotifications: vi.fn(),
	getUnreadCount: vi.fn()
}));

import { inboxMutations } from '#lib/features/notifications/queries.ts';
import type { NotificationDto } from '#lib/features/notifications/schemas.ts';
import { fakeNotification } from '../../../support/fake/vitest.ts';

const LIST = ['notifications', 'list'];
const COUNT = ['notifications', 'unread-count'];

interface Pages {
	pages: Array<{ items: NotificationDto[] }>;
	pageParams: unknown[];
}
interface Opts {
	onMutate: (id: unknown) => Promise<unknown>;
	onError: (e: Error, id: unknown, ctx: unknown) => Promise<void>;
	onSuccess: (data: unknown, id: unknown) => Promise<void>;
}

let qc: QueryClient;
let a: NotificationDto;
let b: NotificationDto;
let c: NotificationDto;
const states = () =>
	(qc.getQueryData<Pages>(LIST)?.pages ?? []).flatMap((p) => p.items.map((n) => n.state));

beforeEach(() => {
	qc = new QueryClient();
	state.qc = qc;
	state.all = [];
	a = fakeNotification({ state: 'unread' });
	b = fakeNotification({ state: 'unread' });
	c = fakeNotification({ state: 'read' });
	qc.setQueryData<Pages>(LIST, {
		pages: [{ items: [a, b] }, { items: [c] }],
		pageParams: [undefined, 'c2']
	});
});

/** markRead, markAllRead, dismiss: the order `inboxMutations` creates them in. */
function writes() {
	inboxMutations();
	const [markRead, markAllRead, dismiss] = state.all as unknown as Opts[];
	return { markRead: markRead!, markAllRead: markAllRead!, dismiss: dismiss! };
}

describe('the inbox writes', () => {
	it('mark read flips that notice in every loaded page and touches no other', async () => {
		await writes().markRead.onMutate(a.id);
		expect(states()).toEqual(['read', 'unread', 'read']);
	});

	it('dismiss takes the notice out of the pages, as Go leaves it out; mark all read reads every unread one', async () => {
		const w = writes();
		await w.dismiss.onMutate(c.id);
		expect(states()).toEqual(['unread', 'unread']);
		await w.markAllRead.onMutate(undefined);
		expect(states()).toEqual(['read', 'read']);
	});

	it('re-reads the badge and only marks the list stale: no page is fetched again', async () => {
		const w = writes();
		const spy = vi.spyOn(qc, 'invalidateQueries');
		await w.dismiss.onSuccess(undefined, b.id);
		expect(spy).toHaveBeenCalledWith({ queryKey: COUNT });
		expect(spy).toHaveBeenCalledWith({ queryKey: LIST, refetchType: 'none' });
		expect(spy).toHaveBeenCalledTimes(2);
	});

	it('puts the pages back when the write fails', async () => {
		const w = writes();
		const ctx = await w.dismiss.onMutate(a.id);
		expect(states()).toEqual(['unread', 'read']);
		await w.dismiss.onError(new Error('no'), a.id, ctx);
		expect(states()).toEqual(['unread', 'unread', 'read']);
	});
});
