/**
 * A browser history for component tests of `createPaneSelection`: SvelteKit's `goto` (with `state`, `replace`,
 * `shallow`) writes entries, and `history.go(delta)` / `back()` / `forward()` walk them the way popstate would,
 * putting each entry's URL and `page.state` back on the reactive test page.
 *
 *   const nav = vi.hoisted(() => ({ page: undefined as unknown as TestPage, history: undefined as unknown as FakeHistory }));
 *   vi.mock('$app/state', ...createReactiveUrlPage...);
 *   vi.mock('$app/navigation', ... goto: (to, opts) => nav.history.goto(to, opts));
 *   beforeEach(() => (nav.history = createFakeHistory(nav.page)));
 */
import { vi } from 'vitest';

export interface TestPage {
	url: URL;
	state: App.PageState;
}

interface Entry {
	url: URL;
	state: App.PageState;
}

export interface FakeHistory {
	goto(to: string | URL, opts?: { state?: App.PageState; replace?: boolean }): Promise<void>;
	go(delta: number): void;
	back(): void;
	forward(): void;
	/** how many entries there are, and which one is shown */
	readonly length: number;
	readonly index: number;
	/** every `goto` the code made, in order */
	readonly calls: Array<{ to: string; opts?: Record<string, unknown> }>;
	restore(): void;
}

export function createFakeHistory(page: TestPage): FakeHistory {
	const entries: Entry[] = [{ url: page.url, state: page.state ?? {} }];
	let index = 0;
	const calls: FakeHistory['calls'] = [];

	const show = () => {
		page.url = entries[index].url;
		page.state = entries[index].state;
	};
	const go = (delta: number) => {
		index = Math.max(0, Math.min(entries.length - 1, index + delta));
		show();
	};
	const spy = vi.spyOn(window.history, 'go').mockImplementation((delta?: number) => go(delta ?? 0));

	return {
		goto(to, opts = {}) {
			calls.push({ to: String(to), opts: opts as Record<string, unknown> });
			const entry = { url: new URL(String(to), page.url), state: opts.state ?? {} };
			if (opts.replace) entries[index] = entry;
			else {
				entries.splice(index + 1);
				entries.push(entry);
				index = entries.length - 1;
			}
			show();
			return Promise.resolve();
		},
		go,
		back: () => go(-1),
		forward: () => go(1),
		get length() {
			return entries.length;
		},
		get index() {
			return index;
		},
		calls,
		restore: () => spy.mockRestore()
	};
}
