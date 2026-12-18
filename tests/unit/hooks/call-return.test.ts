/**
 * `createCallReturn` (W3 lists 4, Task 3): after a call link is tapped the page goes to the background (the phone
 * app); when the person comes back within 30 minutes it offers to log the call, once.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCallReturn } from '#lib/hooks/use-call-return.svelte.ts';

const MINUTE = 60_000;
let visibility: DocumentVisibilityState = 'visible';

function change(to: DocumentVisibilityState) {
	visibility = to;
	document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
	vi.useFakeTimers();
	visibility = 'visible';
	vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('createCallReturn', () => {
	it('offers once on return', () => {
		const onReturn = vi.fn();
		const call = createCallReturn(onReturn);
		call.called();
		change('hidden');
		expect(onReturn).not.toHaveBeenCalled();
		change('visible');
		expect(onReturn).toHaveBeenCalledTimes(1);
		change('hidden');
		change('visible');
		expect(onReturn).toHaveBeenCalledTimes(1);
		call.dispose();
	});

	it('offers nothing when no call was made', () => {
		const onReturn = vi.fn();
		const call = createCallReturn(onReturn);
		change('hidden');
		change('visible');
		expect(onReturn).not.toHaveBeenCalled();
		call.dispose();
	});

	it('offers nothing when the person is back after more than 30 minutes', () => {
		const onReturn = vi.fn();
		const call = createCallReturn(onReturn);
		call.called();
		change('hidden');
		vi.advanceTimersByTime(31 * MINUTE);
		change('visible');
		expect(onReturn).not.toHaveBeenCalled();
		call.dispose();
	});

	it('a second tap restarts the window', () => {
		const onReturn = vi.fn();
		const call = createCallReturn(onReturn);
		call.called();
		vi.advanceTimersByTime(25 * MINUTE);
		call.called();
		change('hidden');
		vi.advanceTimersByTime(25 * MINUTE);
		change('visible');
		expect(onReturn).toHaveBeenCalledTimes(1);
		call.dispose();
	});

	it('stops listening when disposed', () => {
		const onReturn = vi.fn();
		const call = createCallReturn(onReturn);
		call.called();
		call.dispose();
		change('hidden');
		change('visible');
		expect(onReturn).not.toHaveBeenCalled();
	});
});
