/**
 * The leaver's queries (ADR 0077): which reads run when, the keys they sit under, how a running hand-over is
 * polled, and that sending a stuck one again writes the answer into the member's detail.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InfiniteListOptions } from '#lib/hooks/use-infinite-list.svelte.ts';
import { QueryClient } from '@tanstack/svelte-query';

type Opts = Record<string, (...a: never[]) => unknown> & {
	queryKey: readonly unknown[];
	enabled?: boolean;
};
const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	queries: [] as Array<() => Record<string, unknown>>,
	lists: [] as InfiniteListOptions<unknown>[]
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (fn: () => Record<string, unknown>) => {
				h.queries.push(fn);
				return {};
			}
		}
	)
);
vi.mock('#lib/hooks/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	createInfiniteList: (o: InfiniteListOptions<unknown>) => {
		h.lists.push(o);
		return {};
	}
}));
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
const gw = vi.hoisted(() => ({
	listAllUsers: vi.fn(),
	getUser: vi.fn(),
	getHandoverPreview: vi.fn(),
	listReportingHistory: vi.fn(),
	listUsersPage: vi.fn(),
	retryHandover: vi.fn(),
	getMemberNames: vi.fn()
}));
vi.mock('#lib/features/users/api.ts', () => gw);
vi.mock('#lib/features/users/api', () => gw);
vi.mock('#lib/features/roles/api.ts', () => ({}));
vi.mock('#lib/features/roles/api', () => ({}));
vi.mock('#lib/features/permission-requests/api.ts', () => ({}));
vi.mock('#lib/features/permission-requests/api', () => ({}));

import {
	directReportsQuery,
	handoverPreviewQuery,
	leaverReportsQuery,
	memberDetailWhileOpen,
	memberNamesQuery,
	reportingHistoryList,
	retryHandoverMutation,
	userDetailQuery,
	usersKeys
} from '#lib/features/users/queries.ts';
import { fakeMember, fakeUserHandover } from '../../../support/fake/vitest.ts';

const signal = new AbortController().signal;
/** The options of the latest `createQuery` call. */
const last = () => h.queries.at(-1)!() as unknown as Opts;

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	h.queries = [];
	h.lists = [];
});

describe('leaverReportsQuery', () => {
	it('reads the active members whose manager left, as rows, and only when enabled', async () => {
		gw.listAllUsers.mockResolvedValue({ items: [{ membership_id: 'm1' }] });
		leaverReportsQuery(() => false);
		const o = last();
		expect(o.enabled).toBe(false);
		expect(o.queryKey).toEqual(usersKeys.leaverReports());
		await o.queryFn({ signal } as never);
		// no load transport: the page's own read
		expect(gw.listAllUsers).toHaveBeenCalledWith('active', signal, { manager: 'left' }, undefined);
		expect(o.select({ items: ['row'] } as never)).toEqual(['row']);
		leaverReportsQuery();
		expect(last().enabled).toBe(true);
	});
});

describe('directReportsQuery', () => {
	it('reads every report of a member whatever their status, and nothing without a member', async () => {
		gw.listAllUsers.mockResolvedValue({ items: [] });
		directReportsQuery(() => 'm1');
		const o = last();
		expect(o.enabled).toBe(true);
		expect(o.queryKey).toEqual(usersKeys.filtered('all', { reports_to: 'm1' }));
		await o.queryFn({ signal } as never);
		expect(gw.listAllUsers).toHaveBeenCalledWith('all', signal, { reports_to: 'm1' });
		directReportsQuery(() => undefined);
		expect(last().enabled).toBe(false);
	});
});

describe('memberNamesQuery', () => {
	it('sorts and dedupes the ids into the key, and waits for ids and for its gate', () => {
		memberNamesQuery(() => ['b', 'a', 'b']);
		expect(last().queryKey).toEqual([...usersKeys.names(), 'set', ['a', 'b']]);
		expect(last().enabled).toBe(true);
		memberNamesQuery(() => []);
		expect(last().enabled).toBe(false);
		memberNamesQuery(
			() => ['a'],
			() => false
		);
		expect(last().enabled).toBe(false);
	});

	it('resolves through the per-id cache', async () => {
		gw.getMemberNames.mockResolvedValue(new Map([['a', { id: 'a', display_name: 'Asha' }]]));
		memberNamesQuery(() => ['a']);
		const names = (await last().queryFn({ signal } as never)) as Map<string, unknown>;
		expect(names.get('a')).toMatchObject({ display_name: 'Asha' });
		expect(gw.getMemberNames).toHaveBeenCalledWith(['a'], signal);
	});
});

describe('handoverPreviewQuery', () => {
	it('reads fresh for the member the dialog is on, and nothing for no member', async () => {
		handoverPreviewQuery(() => 'm1');
		const o = last();
		expect(o).toMatchObject({ enabled: true, staleTime: 0 });
		expect(o.queryKey).toEqual(usersKeys.handoverPreview('m1'));
		await o.queryFn({ signal } as never);
		expect(gw.getHandoverPreview).toHaveBeenCalledWith('m1', signal);
		handoverPreviewQuery(() => undefined);
		expect(last().enabled).toBe(false);
		expect(last().queryKey).toEqual(usersKeys.handoverPreview(''));
	});
});

describe('reportingHistoryList', () => {
	it('reads the member history page by page and is off without a member', async () => {
		let id = 'm1';
		reportingHistoryList(() => id);
		const o = h.lists[0]!;
		expect(o.read().queryKey).toEqual(usersKeys.reportingHistory('m1'));
		expect(o.enabled!()).toBe(true);
		await o.read().queryFn({ cursor: 'c2', signal } as never);
		expect(gw.listReportingHistory).toHaveBeenCalledWith('m1', { cursor: 'c2' }, signal);
		id = '';
		expect(o.enabled!()).toBe(false);
	});
});

describe('userDetailQuery', () => {
	/** One poll read of the member: the queryFn runs and its answer lands in the cache, as a fetch does. */
	const read = async (o: Opts, status: string) => {
		const member = fakeMember({
			handover: fakeUserHandover({ status: status as never, work: [] })
		});
		// a fetch always has its entry: seed it with what the read will find, so the read is not a change
		if (!h.qc.getQueryData(usersKeys.detail('m1')))
			h.qc.setQueryData(usersKeys.detail('m1'), member);
		gw.getUser.mockResolvedValueOnce(member);
		h.qc.setQueryData(usersKeys.detail('m1'), await o.queryFn({ signal } as never));
	};
	const poll = (o: Opts) =>
		o.refetchInterval!(h.qc.getQueryCache().find({ queryKey: usersKeys.detail('m1') }) as never);

	it('asks again, less often each time, only while the hand-over runs', async () => {
		userDetailQuery(() => 'm1');
		const o = last();
		expect(o.queryKey).toEqual(usersKeys.detail('m1'));
		await read(o, 'running');
		expect(poll(o)).toBe(2000);
		await read(o, 'running');
		await read(o, 'running');
		expect(poll(o)).toBe(4500);
		await read(o, 'needs_attention');
		expect(poll(o)).toBe(false);
		await read(o, 'done');
		expect(poll(o)).toBe(false);
	});

	it('sending a stuck hand-over again gives the poll its full budget back', async () => {
		userDetailQuery(() => 'm1');
		const o = last();
		for (let i = 0; i < 20; i++) await read(o, 'running');
		expect(poll(o)).toBe(false);
		// the answer of the retry is written into the detail: not a read, and the hand-over runs again
		h.qc.setQueryData(
			usersKeys.detail('m1'),
			fakeMember({ handover: fakeUserHandover({ status: 'running', work: [] }) })
		);
		expect(poll(o)).toBe(2000);
	});

	it('is off without a member', () => {
		userDetailQuery(() => '');
		expect(last().enabled).toBe(false);
	});

	it('marks the lists stale when the hand-over changed state under a re-read, and only then', async () => {
		const spy = vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
		const running = fakeMember({ handover: fakeUserHandover({ status: 'running', work: [] }) });
		const done = fakeMember({ handover: fakeUserHandover({ status: 'done', work: [] }) });
		userDetailQuery(() => 'm1');
		const { queryFn } = last();

		// nothing cached yet: nothing to compare with
		gw.getUser.mockResolvedValueOnce(running);
		await queryFn({ signal } as never);
		expect(spy).not.toHaveBeenCalled();

		// the same state again
		h.qc.setQueryData(usersKeys.detail('m1'), running);
		gw.getUser.mockResolvedValueOnce(running);
		await queryFn({ signal } as never);
		expect(spy).not.toHaveBeenCalled();

		// it settled
		gw.getUser.mockResolvedValueOnce(done);
		expect(await queryFn({ signal } as never)).toBe(done);
		expect(spy).toHaveBeenCalledWith({ queryKey: usersKeys.list() });
	});
});

describe('memberDetailWhileOpen', () => {
	it('reads the detail fresh only while open, and shows the row until the read lands', () => {
		const row = { membership_id: 'm1' };
		let open = true;
		const w = memberDetailWhileOpen(
			() => open,
			() => row
		);
		expect(last()).toMatchObject({ enabled: true, staleTime: 0 });
		expect(last().refetchInterval).toBeUndefined(); // the open sheet reads fresh, it does not poll
		expect(last().queryKey).toEqual(usersKeys.detail('m1'));
		expect(w.member).toBe(row);
		open = false;
		expect(last().enabled).toBe(false);
	});

	it('is off with no row', () => {
		memberDetailWhileOpen(
			() => true,
			() => null
		);
		expect(last().enabled).toBe(false);
	});
});

describe('retryHandoverMutation', () => {
	it('writes the answer into the detail and marks the lists stale', async () => {
		const spy = vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
		const member = fakeMember({ handover: fakeUserHandover({ status: 'running', work: [] }) });
		gw.retryHandover.mockResolvedValue(member);
		const m = retryHandoverMutation() as unknown as { mutate: (id: string) => Promise<unknown> };
		await m.mutate('m1');
		expect(gw.retryHandover).toHaveBeenCalledWith('m1');
		expect(h.qc.getQueryData(usersKeys.detail('m1'))).toBe(member);
		expect(spy).toHaveBeenCalledWith(expect.objectContaining({ queryKey: usersKeys.list() }));
	});
});
