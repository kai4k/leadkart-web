import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictError } from '#lib/api/api-errors.ts';
import { whileInProgress } from '#lib/api/in-progress.ts';

const inProgress = (retryAfterSeconds?: number) => {
	const e = new ConflictError();
	e.code = 'idempotency.in_progress';
	e.retryAfterSeconds = retryAfterSeconds;
	return e;
};

describe('a money write whose command is still being carried out', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('is asked again after the pause Go named, and answers what the first request made', async () => {
		const call = vi.fn().mockRejectedValueOnce(inProgress(2)).mockResolvedValue('made');
		const answer = whileInProgress(call);
		await vi.advanceTimersByTimeAsync(1999);
		expect(call).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		await expect(answer).resolves.toBe('made');
		expect(call).toHaveBeenCalledTimes(2);
	});

	it('waits one second when Go named none, and never more than five', async () => {
		const call = vi
			.fn()
			.mockRejectedValueOnce(inProgress())
			.mockRejectedValueOnce(inProgress(900))
			.mockResolvedValue('made');
		const answer = whileInProgress(call);
		await vi.advanceTimersByTimeAsync(1000);
		expect(call).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(5000);
		await expect(answer).resolves.toBe('made');
	});

	it('gives up after a few asks and says what Go said', async () => {
		const stuck = inProgress(1);
		const call = vi.fn().mockRejectedValue(stuck);
		const answer = whileInProgress(call).catch((e: unknown) => e);
		await vi.advanceTimersByTimeAsync(10_000);
		expect(await answer).toBe(stuck);
		expect(call).toHaveBeenCalledTimes(4);
	});

	it('leaves every other refusal alone', async () => {
		const other = new ConflictError();
		other.code = 'payment_duplicate_reference';
		const call = vi.fn().mockRejectedValue(other);
		await expect(whileInProgress(call)).rejects.toBe(other);
		expect(call).toHaveBeenCalledTimes(1);
	});
});
