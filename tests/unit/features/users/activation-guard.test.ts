import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Nav = { cancel: () => void; type: string; willUnload: boolean };
const h = vi.hoisted(() => ({ callback: undefined as ((nav: Nav) => void) | undefined }));
vi.mock('$app/navigation', () => ({
	beforeNavigate: (cb: (nav: Nav) => void) => {
		h.callback = cb;
	}
}));

import { inRoot } from '../../hooks/root.svelte.ts';
import type { Activation } from '#lib/features/users/activation.svelte.ts';
import { useActivationLeaveGuard } from '#lib/features/users/activation-guard.svelte.ts';
import { ACTIVATION_LEAVE_GUARD } from '#lib/features/users/view-models-activation.ts';
import { confirmLeave } from '#lib/hooks/use-leave-guard.svelte.ts';

let current: Activation | null = null;
let dispose: () => void;
let confirmSpy: ReturnType<typeof vi.spyOn>;
const nav = (): Nav => ({ cancel: vi.fn(), type: 'link', willUnload: false });
const activation = (unsaved: boolean) => ({ unsaved }) as Activation;

beforeEach(() => {
	current = null;
	confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
	dispose = inRoot(() => useActivationLeaveGuard(() => current)).dispose;
});
afterEach(() => {
	dispose();
	confirmSpy.mockRestore();
});

// review I2: an activation in flight, or its result holding passwords not yet saved, asks before the page is left
describe('useActivationLeaveGuard', () => {
	it('no activation yet: leaving asks nothing', () => {
		const n = nav();
		h.callback!(n);
		expect(confirmSpy).not.toHaveBeenCalled();
		expect(n.cancel).not.toHaveBeenCalled();
	});

	it('nothing unsaved: leaving asks nothing', () => {
		current = activation(false);
		h.callback!(nav());
		expect(confirmSpy).not.toHaveBeenCalled();
	});

	it('unsaved and the user declines: a link stays, with the activation copy', () => {
		current = activation(true);
		const n = nav();
		h.callback!(n);
		expect(confirmSpy).toHaveBeenCalledWith(ACTIVATION_LEAVE_GUARD);
		expect(n.cancel).toHaveBeenCalledOnce();
	});

	it('unsaved: a row that opens with goto asks too (confirmLeave)', () => {
		current = activation(true);
		expect(confirmLeave()).toBe(false);
		current = activation(false);
		expect(confirmLeave()).toBe(true);
	});

	it('unsaved: closing the tab asks the browser prompt', () => {
		current = activation(true);
		dispose();
		dispose = inRoot(() => useActivationLeaveGuard(() => current)).dispose;
		flushSync();
		const e = new Event('beforeunload', { cancelable: true });
		window.dispatchEvent(e);
		expect(e.defaultPrevented).toBe(true);
	});
});
