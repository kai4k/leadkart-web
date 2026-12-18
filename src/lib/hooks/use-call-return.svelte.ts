/**
 * `createCallReturn`: the moment a person comes back from a phone call (W3 lists 4, Task 3). A `tel:` link hands the
 * call to the phone app, which sends this page to the background; when it is visible again within 30 minutes of the
 * tap, `onReturn` runs once (the record offers "Log this call"). `called()` arms it (each tap restarts the window);
 * nothing is listened to while it is not armed. A call to a number the page cannot see never ends, so the window
 * closes: a person back after half an hour is not asked.
 *
 * Svelte canon: a factory with plain state; the owner calls `dispose()` when its component goes
 * (`$effect(() => () => call.dispose())`).
 */
const WINDOW_MS = 30 * 60_000;

export interface CallReturn {
	/** a call link was tapped: arm */
	called(): void;
	dispose(): void;
}

export function createCallReturn(onReturn: () => void): CallReturn {
	let calledAt: number | null = null;

	function onVisibility() {
		if (calledAt === null || document.visibilityState !== 'visible') return;
		const within = Date.now() - calledAt <= WINDOW_MS;
		disarm();
		if (within) onReturn();
	}
	function disarm() {
		calledAt = null;
		document.removeEventListener('visibilitychange', onVisibility);
	}

	return {
		called() {
			if (calledAt === null) document.addEventListener('visibilitychange', onVisibility);
			calledAt = Date.now();
		},
		dispose: disarm
	};
}
