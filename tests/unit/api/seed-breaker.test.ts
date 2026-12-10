import { describe, expect, it, vi } from 'vitest';
import { createSeedBreaker } from '#lib/api/seed-breaker.ts';

// The per-process breaker of the server-rendered first screen: N loads in a row that run out of time turn the reads
// off for a cool-off window, then one load tries; its verdict decides.
function breaker() {
	let now = 0;
	const onOpen = vi.fn();
	const b = createSeedBreaker({ threshold: 3, coolOffMs: 30_000, now: () => now, onOpen });
	return { b, onOpen, advance: (ms: number) => (now += ms) };
}

function timeOut(b: ReturnType<typeof createSeedBreaker>, times: number) {
	for (let i = 0; i < times; i++) {
		expect(b.allow()).toBe(true);
		b.record('timeout');
	}
}

describe('createSeedBreaker', () => {
	it('lets every load read while loads answer in time', () => {
		const { b } = breaker();
		for (let i = 0; i < 10; i++) {
			expect(b.allow()).toBe(true);
			b.record('ok');
		}
	});

	it('opens after the threshold of timeouts in a row, and says so once', () => {
		const { b, onOpen } = breaker();
		timeOut(b, 3);
		expect(b.allow()).toBe(false);
		expect(b.allow()).toBe(false);
		expect(onOpen).toHaveBeenCalledTimes(1);
		expect(onOpen).toHaveBeenCalledWith(3, 30_000);
	});

	it('a load in time resets the count', () => {
		const { b } = breaker();
		timeOut(b, 2);
		b.allow();
		b.record('ok');
		timeOut(b, 2);
		expect(b.allow()).toBe(true);
	});

	it('after the cool-off lets exactly one load try; the others wait for its verdict', () => {
		const { b, advance } = breaker();
		timeOut(b, 3);
		advance(29_999);
		expect(b.allow()).toBe(false);
		advance(1);
		expect(b.allow()).toBe(true);
		expect(b.allow()).toBe(false);
	});

	it('a probe in time closes it', () => {
		const { b, advance } = breaker();
		timeOut(b, 3);
		advance(30_000);
		b.allow();
		b.record('ok');
		expect(b.allow()).toBe(true);
		expect(b.allow()).toBe(true);
	});

	it('a probe that runs out of time opens it for another cool-off', () => {
		const { b, advance, onOpen } = breaker();
		timeOut(b, 3);
		advance(30_000);
		b.allow();
		b.record('timeout');
		expect(b.allow()).toBe(false);
		expect(onOpen).toHaveBeenCalledTimes(2);
		advance(30_000);
		expect(b.allow()).toBe(true);
	});

	it('a probe with nothing to read gives no verdict: the next load tries', () => {
		const { b, advance } = breaker();
		timeOut(b, 3);
		advance(30_000);
		b.allow();
		b.record('none');
		expect(b.allow()).toBe(true);
		expect(b.allow()).toBe(false);
	});
});
