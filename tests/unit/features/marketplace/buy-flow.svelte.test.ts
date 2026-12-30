import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/api-errors.ts';
import { createBuyCore } from '#lib/features/marketplace/buy-flow.svelte.ts';

const watch = () => ({ start: vi.fn(), stop: vi.fn(), purchase: null, state: 'idle' as const });

describe('the buy', () => {
	it('cannot be entered twice: a second press while one is in flight sends nothing', async () => {
		let release: (v: { id: string; purchase: null }) => void = () => {};
		const request = vi.fn(() => new Promise<{ id: string; purchase: null }>((r) => (release = r)));
		const core = createBuyCore({ request, watch: watch(), onUnknown: vi.fn() });
		const first = core.buy('lead-1');
		void core.buy('lead-1');
		expect(request).toHaveBeenCalledTimes(1);
		release({ id: 'p1', purchase: null });
		await first;
	});

	it('a 201 starts the watch', async () => {
		const w = watch();
		const core = createBuyCore({
			request: () => Promise.resolve({ id: 'p1', purchase: null }),
			watch: w,
			onUnknown: vi.fn()
		});
		await core.buy('lead-1');
		expect(w.start).toHaveBeenCalledWith('p1', null);
		expect(core.error).toBeNull();
	});

	it('purchase_pending after a lost 201 is Confirming, never a refusal', async () => {
		const onUnknown = vi.fn();
		const core = createBuyCore({
			request: () => Promise.reject(new ApiError(409, undefined, 'purchase_pending')),
			watch: watch(),
			onUnknown
		});
		await core.buy('lead-1');
		expect(core.error).toBeNull();
		expect(core.confirming).toBe(true);
		// the lead is re-read: its purchase says which one to poll
		expect(onUnknown).toHaveBeenCalledOnce();
	});

	it('a member picked on a press Go answers purchase_pending is said not to have been applied', async () => {
		const pending = () => Promise.reject(new ApiError(409, undefined, 'purchase_pending'));
		const picked = createBuyCore({ request: pending, watch: watch(), onUnknown: vi.fn() });
		await picked.buy('lead-1', 'm-2');
		expect(picked.assigneeKept).toBe(true);
		const none = createBuyCore({ request: pending, watch: watch(), onUnknown: vi.fn() });
		await none.buy('lead-1');
		expect(none.assigneeKept).toBe(false);
	});

	it('a refusal shows its sentence and frees the button', async () => {
		const core = createBuyCore({
			request: () => Promise.reject(new ApiError(409, undefined, 'lead_sold_out')),
			watch: watch(),
			onUnknown: vi.fn()
		});
		await core.buy('lead-1');
		expect(core.error).not.toBeNull();
		expect(core.confirming).toBe(false);
		expect(core.requesting).toBe(false);
	});
});
