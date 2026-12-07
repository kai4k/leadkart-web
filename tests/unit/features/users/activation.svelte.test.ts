/**
 * Activating switched-off members in bulk (ADR 0079): chosen ones in calls of 50, or every one in calls until Go says
 * nothing remains. Every temporary password received is kept (and shown once) even when a later call fails, a call
 * that activates nobody ends the loop, and closing the result drops every password, from this factory and from the
 * query client alike.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';
import { fake } from '../../../support/fake/vitest.ts';
import {
	ActivateUsersResponse,
	ActivatedUserDto,
	SkippedUserDto
} from '../../../../src/lib/api/generated/openapi-zod.ts';
import { ApiError } from '#lib/api/errors.ts';
import { createActivation } from '#lib/features/users/activation.svelte.ts';
import type {
	ActivateUsersRequest,
	ActivateUsersResponse as Answer
} from '#lib/features/users/types.ts';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
const gw = vi.hoisted(() => ({ activateMembers: vi.fn() }));
vi.mock('#lib/features/users/api.ts', () => gw);
vi.mock('#lib/features/users/api', () => gw);

import { activateMembersMutation } from '#lib/features/users/queries.ts';

const people = (n: number, from = 0) =>
	Array.from({ length: n }, (_, i) =>
		fake(ActivatedUserDto, {
			membership_id: `00000000-0000-4000-8000-${String(from + i).padStart(12, '0')}`,
			temporary_password: `Tmp-Pass-${String(from + i).padStart(7, '0')}`,
			person_existed: false
		})
	);
const answer = (over: Partial<Answer>): Answer =>
	fake(ActivateUsersResponse, {
		activated: [],
		skipped: [],
		remaining: 0,
		not_allowed: 0,
		...over
	});
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ids = (n: number) => Array.from({ length: n }, (_, i) => uuid(1000 + i));

function fakeMutation(...answers: Array<Answer | Error>) {
	const mutateAsync = vi.fn<(req: ActivateUsersRequest) => Promise<Answer>>();
	for (const a of answers) {
		if (a instanceof Error) mutateAsync.mockRejectedValueOnce(a);
		else mutateAsync.mockResolvedValueOnce(a);
	}
	return { mutateAsync, reset: vi.fn() };
}

describe('createActivation', () => {
	it('activates all in calls until nothing remains', async () => {
		const m = fakeMutation(
			answer({ activated: people(50), remaining: 70 }),
			answer({ activated: people(50, 50), remaining: 20 }),
			answer({ activated: people(20, 100), remaining: 0, not_allowed: 3 })
		);
		const a = createActivation(m);
		await a.all();
		expect(m.mutateAsync).toHaveBeenCalledTimes(3);
		for (const [req] of m.mutateAsync.mock.calls)
			expect(req).toEqual({ membership_ids: null, all_inactive: true });
		expect(a.activated.map((p) => p.temporary_password)).toEqual(
			people(120).map((p) => p.temporary_password)
		);
		expect(a.notAllowed).toBe(3);
		expect(a.error).toBeNull();
		expect(a.running).toBe(false);
		expect(a.done).toBe(true);
	});

	it('keeps the passwords of the calls that succeeded', async () => {
		const failure = ApiError.fromResponse(new Response(null, { status: 429 }), {
			error: 'rate_limited'
		});
		const m = fakeMutation(
			answer({ activated: people(50), remaining: 70 }),
			answer({ activated: people(50, 50), remaining: 20 }),
			failure
		);
		const a = createActivation(m);
		await a.all();
		expect(m.mutateAsync).toHaveBeenCalledTimes(3);
		expect(a.activated).toHaveLength(100);
		expect(a.activated[99].temporary_password).toBe('Tmp-Pass-0000099');
		expect(a.error).toBe(failure);
		expect(a.running).toBe(false);
	});

	// review M-3: Go may skip the same member again on the next call of a run; the result lists each member once, with
	// the last word Go said about them (and not at all once a later call activated them)
	it('lists a member Go skipped on several calls of one run once, with the last reason', async () => {
		const skip = (n: number, code: 'changed' | 'forbidden') =>
			fake(SkippedUserDto, { membership_id: uuid(n), code });
		const m = fakeMutation(
			answer({
				activated: people(1),
				skipped: [skip(1, 'changed'), skip(2, 'changed')],
				remaining: 2
			}),
			answer({ activated: people(1, 1), skipped: [skip(1, 'forbidden')], remaining: 1 }),
			answer({ activated: [fake(ActivatedUserDto, { membership_id: uuid(2) })], remaining: 0 })
		);
		const a = createActivation(m);
		await a.all();
		expect(m.mutateAsync).toHaveBeenCalledTimes(3);
		expect(a.skipped.map((s) => [s.membership_id, s.code])).toEqual([[uuid(1), 'forbidden']]);
	});

	it('stops when a call activates nobody, and says how many remain (review M6)', async () => {
		const m = fakeMutation(answer({ activated: [], remaining: 5 }));
		const a = createActivation(m);
		await a.all();
		expect(m.mutateAsync).toHaveBeenCalledTimes(1);
		expect(a.activated).toEqual([]);
		expect(a.remaining).toBe(5);
		expect(a.done).toBe(true);
	});

	it('remembers what the last call left over, and nothing once it is cleared', async () => {
		const m = fakeMutation(
			answer({ activated: people(2), remaining: 3 }),
			answer({ activated: [], remaining: 3 })
		);
		const a = createActivation(m);
		await a.all();
		expect(a.remaining).toBe(3);
		a.clear();
		expect(a.remaining).toBe(0);
	});

	// review I2: leaving the page loses the passwords; the run is unsaved while it runs and while its result holds a
	// password nobody has closed
	it('is unsaved while running and while its result holds a password', async () => {
		let release!: (a: Answer) => void;
		const mutateAsync = vi.fn(() => new Promise<Answer>((r) => (release = r)));
		const a = createActivation({ mutateAsync, reset: vi.fn() });
		expect(a.unsaved).toBe(false);
		const run = a.selected([uuid(1)]);
		expect(a.unsaved).toBe(true);
		release(answer({ activated: people(1) }));
		await run;
		expect(a.unsaved).toBe(true);
		a.clear();
		expect(a.unsaved).toBe(false);
	});

	it('is saved when the result holds no password (everyone keeps their sign-in)', async () => {
		const kept = fake(ActivatedUserDto, { membership_id: uuid(7), person_existed: true });
		const a = createActivation(fakeMutation(answer({ activated: [kept] })));
		await a.selected([uuid(7)]);
		expect(a.done).toBe(true);
		expect(a.unsaved).toBe(false);
	});

	it('sends selected ids in chunks of 50', async () => {
		const m = fakeMutation(
			answer({ activated: people(50) }),
			answer({
				activated: people(49, 50),
				skipped: [{ membership_id: ids(100)[99], code: 'changed' }]
			}),
			answer({ activated: people(20, 100) })
		);
		const a = createActivation(m);
		await a.selected(ids(120));
		expect(m.mutateAsync.mock.calls.map(([req]) => req)).toEqual([
			{ membership_ids: ids(120).slice(0, 50), all_inactive: false },
			{ membership_ids: ids(120).slice(50, 100), all_inactive: false },
			{ membership_ids: ids(120).slice(100), all_inactive: false }
		]);
		expect(a.activated).toHaveLength(119);
		expect(a.skipped).toEqual([{ membership_id: ids(100)[99], code: 'changed' }]);
	});

	it('is running while a call is in flight', async () => {
		let settle!: (a: Answer) => void;
		const m = {
			mutateAsync: vi.fn(() => new Promise<Answer>((resolve) => (settle = resolve))),
			reset: vi.fn()
		};
		const a = createActivation(m);
		const run = a.selected([uuid(0)]);
		expect(a.running).toBe(true);
		expect(a.done).toBe(false);
		settle(answer({ activated: people(1) }));
		await run;
		expect(a.running).toBe(false);
	});

	it('never starts a run while one is in flight or over a result nobody has closed', async () => {
		const m = fakeMutation(answer({ activated: people(1) }), answer({ activated: people(1, 1) }));
		const a = createActivation(m);
		const first = a.selected([uuid(0)]);
		await a.selected([uuid(1)]);
		await first;
		await a.all();
		expect(m.mutateAsync).toHaveBeenCalledOnce();
		expect(a.activated[0].temporary_password).toBe('Tmp-Pass-0000000');
		a.clear();
		await a.selected([uuid(1)]);
		expect(m.mutateAsync).toHaveBeenCalledTimes(2);
	});

	it('clear drops every password', async () => {
		const m = fakeMutation(
			answer({ activated: people(2), skipped: [{ membership_id: uuid(2), code: 'left' }] })
		);
		const a = createActivation(m);
		await a.selected([uuid(0), uuid(1), uuid(2)]);
		a.clear();
		expect(a.activated).toEqual([]);
		expect(a.skipped).toEqual([]);
		expect(a.error).toBeNull();
		expect(a.done).toBe(false);
		expect(m.reset).toHaveBeenCalled();
	});
});

describe('the query client holds no password', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		h.qc = new QueryClient();
		vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue();
	});
	afterEach(() => vi.useRealTimers());

	const held = () =>
		JSON.stringify([
			h.qc
				.getQueryCache()
				.getAll()
				.map((q) => q.state.data),
			h.qc
				.getMutationCache()
				.getAll()
				.map((x) => x.state)
		]);

	it('the answer is in the factory only: no query or mutation keeps it, before or after the result closes', async () => {
		const secret = 'Tmp-Never-Cached-777';
		gw.activateMembers.mockResolvedValue(
			answer({
				activated: [fake(ActivatedUserDto, { temporary_password: secret, person_existed: false })]
			})
		);
		const a = createActivation(activateMembersMutation());
		await a.selected(['00000000-0000-4000-8000-000000000001']);
		// gcTime 0: a finished mutation nothing observes goes on the next tick
		await vi.runAllTimersAsync();
		expect(a.activated[0].temporary_password).toBe(secret);
		expect(held()).not.toContain(secret);
		a.clear();
		await vi.runAllTimersAsync();
		expect(a.activated).toEqual([]);
		expect(held()).not.toContain(secret);
	});
});
