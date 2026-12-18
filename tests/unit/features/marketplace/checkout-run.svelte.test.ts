import { describe, expect, it, vi } from 'vitest';
import { createCheckoutRun } from '#lib/features/marketplace/checkout-run.svelte.ts';
import type { LineOutcome } from '#lib/features/marketplace/checkout.ts';

const requested = (leadId: string): LineOutcome => ({
	kind: 'requested',
	leadId,
	purchaseId: undefined
});

function setup(company = 'c1') {
	let at = company;
	const removed: string[] = [];
	const notices: string[] = [];
	let release: () => void = () => {};
	const send = vi.fn(
		async (
			ids: readonly string[],
			signal: AbortSignal,
			onLine: (o: LineOutcome) => void
		): Promise<LineOutcome[]> => {
			const out: LineOutcome[] = [];
			for (const id of ids) {
				if (signal.aborted) {
					out.push({ kind: 'stopped', leadId: id });
					continue;
				}
				await new Promise<void>((r) => (release = r));
				const o = requested(id);
				onLine(o);
				out.push(o);
			}
			return out;
		}
	);
	const run = createCheckoutRun({
		ids: () => ['a', 'b'],
		send,
		remove: (id) => removed.push(id),
		company: () => at,
		notify: { warn: (m) => notices.push(m), error: (m) => notices.push(m) }
	});
	return {
		run,
		send,
		removed,
		notices,
		setCompany: (c: string) => (at = c),
		release: () => release()
	};
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('createCheckoutRun', () => {
	it('a second start while a run is going sends nothing more', async () => {
		const t = setup();
		const first = t.run.start();
		void t.run.start();
		await tick();
		expect(t.send).toHaveBeenCalledTimes(1);
		t.release();
		await tick();
		t.release();
		await first;
		expect(t.removed).toEqual(['a', 'b']);
	});

	it('a company change aborts the run and no later line touches the new company cart', async () => {
		const t = setup('c1');
		const done = t.run.start();
		await tick();
		t.release(); // line a answered under c1
		await tick();
		t.setCompany('c2');
		t.run.syncCompany();
		expect(t.run.stopping).toBe(true);
		t.release(); // line b answered after the switch
		await done;
		expect(t.removed).toEqual(['a']);
		expect(t.run.running).toBe(false);
	});

	it('keeps running when the company is the same', async () => {
		const t = setup('c1');
		const done = t.run.start();
		await tick();
		t.run.syncCompany();
		expect(t.run.stopping).toBe(false);
		t.release();
		await tick();
		t.release();
		await done;
	});
});
