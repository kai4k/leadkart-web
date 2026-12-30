/**
 * An import's credits applied for every party: the run confirms the preview's fingerprint, follows `next_fingerprint` to
 * the end under a new command id each, sums the answers, can be stopped, and never sends again by itself.
 */
import { describe, expect, it, vi } from 'vitest';
import { ApiError, NetworkError, ValidationError } from '#lib/api/api-errors.ts';
import { createImportCreditRun } from '#lib/features/credit/import-credit.svelte.ts';
import type { ApplyImportCreditsResponse as Applied } from '#lib/features/credit/schemas.ts';
import { ApplyImportCreditsResponse } from '#lib/api/generated/contract/orders.ts';
import { fake } from '../../../support/fake/vitest.ts';

const answer = (over: Partial<Applied> = {}): Applied =>
	fake(ApplyImportCreditsResponse, {
		applied_parties: 0,
		applications: 0,
		amount_paise: 0,
		skipped: [],
		remaining_parties: undefined,
		next_fingerprint: undefined,
		...over
	});
const refused = (status: number, body: Record<string, unknown>) =>
	ApiError.fromResponse(new Response(null, { status }), body);
let n = 0;
const run = (apply: (fp: string, id: string) => Promise<Applied>) =>
	createImportCreditRun({ apply, newId: () => `id-${++n}` });

describe('the import credit run', () => {
	it('confirms exactly the fingerprint shown, then follows next_fingerprint to the end', async () => {
		const apply = vi
			.fn()
			.mockResolvedValueOnce(
				answer({ applied_parties: 2, remaining_parties: 1, next_fingerprint: 'fp2' })
			)
			.mockResolvedValueOnce(answer({ applied_parties: 1 }));
		const r = run(apply);
		await r.start('fp1', 3);
		expect(apply.mock.calls.map((c) => c[0])).toEqual(['fp1', 'fp2']);
		expect(r.state).toBe('done');
	});

	it('gives every confirm its own command id', async () => {
		const apply = vi
			.fn()
			.mockResolvedValueOnce(answer({ remaining_parties: 1, next_fingerprint: 'fp2' }))
			.mockResolvedValueOnce(answer());
		await run(apply).start('fp1', 2);
		const ids = apply.mock.calls.map((c) => c[1]);
		expect(new Set(ids).size).toBe(2);
	});

	it('adds applied, skipped and remaining over the batches: they sum to the parties previewed', async () => {
		const skip = {
			party_id: '00000000-0000-4000-8000-000000000009',
			party_name: 'Nine',
			reason: 'changed' as const
		};
		const apply = vi
			.fn()
			.mockResolvedValueOnce(
				answer({
					...{ skipped: [skip], remaining_parties: 2, next_fingerprint: 'fp2' },
					applied_parties: 3,
					applications: 4,
					amount_paise: 900
				})
			)
			.mockResolvedValueOnce(answer({ applied_parties: 2, applications: 2, amount_paise: 100 }));
		const r = run(apply);
		const started = r.start('fp1', 6);
		await started;
		expect(r.applied).toBe(5);
		expect(r.applications).toBe(6);
		expect(r.amountPaise).toBe(1000);
		expect(r.skipped).toEqual([skip]);
		expect(r.done).toBe(6);
		expect(r.total).toBe(6);
		expect(r.remaining).toBe(0);
	});

	it('says how many are done and how many are left while it goes on', async () => {
		let release!: (a: Applied) => void;
		const apply = vi
			.fn()
			.mockResolvedValueOnce(
				answer({ applied_parties: 214, remaining_parties: 398, next_fingerprint: 'fp2' })
			)
			.mockReturnValueOnce(new Promise((res) => (release = res)));
		const r = run(apply);
		const p = r.start('fp1', 612);
		await vi.waitFor(() => expect(apply).toHaveBeenCalledTimes(2));
		expect(r.state).toBe('running');
		expect([r.done, r.total]).toEqual([214, 612]);
		release(answer({ applied_parties: 398 }));
		await p;
		expect(r.done).toBe(612);
	});

	it('Stop ends after the confirm in flight and offers a fresh preview', async () => {
		const apply = vi.fn();
		const r = run(apply);
		apply.mockImplementationOnce(() => {
			r.stop();
			return Promise.resolve(
				answer({ applied_parties: 2, remaining_parties: 5, next_fingerprint: 'fp2' })
			);
		});
		await r.start('fp1', 7);
		expect(apply).toHaveBeenCalledTimes(1);
		expect(r.state).toBe('stopped');
		expect(r.done).toBe(2);
		expect(r.remaining).toBe(5);
	});

	it('a network failure keeps the counts and never re-sends by itself', async () => {
		const apply = vi
			.fn()
			.mockResolvedValueOnce(
				answer({ applied_parties: 2, remaining_parties: 3, next_fingerprint: 'fp2' })
			)
			.mockRejectedValueOnce(new NetworkError(new Error('down')));
		const r = run(apply);
		vi.useFakeTimers();
		await r.start('fp1', 5);
		// whatever it put off runs now: nothing sends the batch again
		await vi.runAllTimersAsync();
		vi.useRealTimers();
		expect(apply).toHaveBeenCalledTimes(2);
		expect(r.state).toBe('failed');
		expect(r.applied).toBe(2);
		expect(r.error).toBeInstanceOf(NetworkError);
	});

	it('a fingerprint Go refuses on the first confirm is a stale preview: read again and ask again', async () => {
		const apply = vi
			.fn()
			.mockRejectedValueOnce(new ValidationError({ fingerprint: 'invalid' }, 422));
		const r = run(apply);
		await r.start('old', 3);
		expect(r.state).toBe('refused');
		r.reset();
		expect(r.state).toBe('idle');
	});

	it('nothing_to_apply on the first confirm is refused too', async () => {
		const r = run(vi.fn().mockRejectedValueOnce(refused(409, { error: 'nothing_to_apply' })));
		await r.start('fp', 3);
		expect(r.state).toBe('refused');
	});

	it('nothing_to_apply on a follow-up means someone settled the rest: finished, not an error', async () => {
		const apply = vi
			.fn()
			.mockResolvedValueOnce(
				answer({ applied_parties: 2, remaining_parties: 3, next_fingerprint: 'fp2' })
			)
			.mockRejectedValueOnce(refused(409, { error: 'nothing_to_apply' }));
		const r = run(apply);
		await r.start('fp1', 5);
		expect(r.state).toBe('done');
		expect(r.applied).toBe(2);
		expect(r.remaining).toBe(0);
		expect(r.error).toBeUndefined();
	});

	it('parties a lost answer already wrote come back as changed and are listed, not failed', async () => {
		const skip = {
			party_id: '00000000-0000-4000-8000-000000000001',
			party_name: 'One',
			reason: 'changed' as const
		};
		const r = run(vi.fn().mockResolvedValueOnce(answer({ applied_parties: 1, skipped: [skip] })));
		await r.start('fp', 2);
		expect(r.state).toBe('done');
		expect(r.skipped).toEqual([skip]);
	});
});
