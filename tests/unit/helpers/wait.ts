/**
 * Wait for the app, never for a fixed time: a loaded CI runner overruns any fixed sleep (a 60 ms wait for a lazy
 * dialog went red on shard 1). Each helper retries after a Svelte flush until its check passes, and fails with the
 * check's own message once the patience runs out.
 */
import { flushSync } from 'svelte';
import { vi } from 'vitest';

const PATIENCE = { timeout: 3000, interval: 10 } as const;

/** Retries `check` (an assertion, or a lookup that throws) until it passes, and returns what it returns. */
export function until<T>(check: () => T): Promise<T> {
	return vi.waitFor(() => {
		flushSync();
		return check();
	}, PATIENCE);
}

/** The first element matching `selector` (and showing `text`, when given) under `root`, once it is there. */
export function shown<E extends Element = HTMLElement>(
	selector: string,
	text = '',
	root: ParentNode = document
): Promise<E> {
	return until(() => {
		const found = [...root.querySelectorAll<E>(selector)].find((el) =>
			(el.textContent ?? '').includes(text)
		);
		if (!found) throw new Error(`nothing matches ${selector}${text ? ` showing "${text}"` : ''}`);
		return found;
	});
}

/**
 * For a check that something does NOT happen: runs `act`, then everything it set going — every promise chain, timer,
 * frame and `import()` — so what was going to happen has happened. The clock is faked while it runs, so a timer armed
 * before the call is not one of them: put what arms it inside `act`.
 */
export async function settledAfter(act: () => unknown): Promise<void> {
	const faked = vi.isFakeTimers();
	if (!faked) vi.useFakeTimers();
	try {
		await act();
		await vi.runAllTimersAsync();
		await vi.dynamicImportSettled();
		await vi.runAllTimersAsync();
		flushSync();
	} finally {
		if (!faked) vi.useRealTimers();
	}
}

/**
 * Every promise chain already under way has run: a task boundary comes after all microtasks, however slow the machine,
 * so this is an ordering, not a duration. For work that waits on a timer or an `import()`, wait on what it shows.
 */
export async function drained(): Promise<void> {
	await new Promise((resolve) => setTimeout(resolve));
	flushSync();
}

/** The open dialog (or alert dialog) once it shows `text`: bits-ui mounts it on a later tick. */
export function openDialog(text = ''): Promise<HTMLElement> {
	return shown('[role="dialog"], [role="alertdialog"]', text);
}
