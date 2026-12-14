import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type Component, type ComponentProps } from 'svelte';

const h = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('svelte-sonner', () => ({ toast: { error: h.error } }));

import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
import Shown from '../stubs/LazyShown.svelte';

// A component fetched on first need (`LazyComponent`): the shell's overlays (palette, inbox, shortcut sheet), the
// toaster and the apps' sheets all load through it.
const settle = async () => {
	for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
	flushSync();
};

let target: HTMLElement;
let app: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
	h.error.mockReset();
});
afterEach(() => {
	if (app) unmount(app);
	app = undefined;
	target.remove();
	vi.unstubAllGlobals();
});

type Load = () => Promise<{ default: Component<{ text: string }> }>;

function host(load: Load, init: { when?: boolean; preload?: boolean; onerror?: () => void }) {
	const props = $state({ when: init.when ?? false });
	app = mount(LazyComponent, {
		target,
		props: {
			// the generic component mounts with its default props type: the stand-in's own is narrower
			load: load as unknown as () => Promise<{ default: Component<Record<string, unknown>> }>,
			props: { text: 'the palette' },
			get when() {
				return props.when;
			},
			preload: init.preload,
			onerror: init.onerror ?? (() => {})
		}
	});
	flushSync();
	return props;
}

describe('LazyComponent', () => {
	it('refuses, by type, an owner that opens a piece on demand without saying how to close it', () => {
		type Props = ComponentProps<typeof LazyComponent<{ text: string }>>;
		const load = () => Promise.resolve({ default: Shown });
		// @ts-expect-error -- `when` without `onerror`: a failed chunk would leave the owner open on nothing
		const refused: Props = { load, props: { text: 'x' }, when: true };
		const onDemand: Props = { load, props: { text: 'x' }, when: true, onerror: () => {} };
		const alwaysShown: Props = { load, props: { text: 'x' } };
		expect([refused, onDemand, alwaysShown]).toHaveLength(3);
	});

	it('loads nothing until it is needed, then once, and stays', async () => {
		const load = vi.fn<Load>(() => Promise.resolve({ default: Shown }));
		const props = host(load, {});
		await settle();
		expect(load).not.toHaveBeenCalled();
		props.when = true;
		flushSync();
		await settle();
		expect(target.textContent).toContain('the palette');
		props.when = false;
		flushSync();
		props.when = true;
		flushSync();
		await settle();
		expect(load).toHaveBeenCalledTimes(1);
		expect(target.textContent).toContain('the palette');
	});

	it('a chunk that fails while needed says so, hands back to its owner, and is asked for again next time', async () => {
		const load = vi
			.fn<Load>()
			.mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module'))
			.mockResolvedValueOnce({ default: Shown });
		const onerror = vi.fn();
		const props = host(load, { onerror });
		props.when = true;
		flushSync();
		await settle();
		expect(onerror).toHaveBeenCalledTimes(1);
		expect(h.error).toHaveBeenCalledTimes(1);
		expect(target.textContent).not.toContain('the palette');

		// the owner closed it; the next open asks again
		props.when = false;
		flushSync();
		props.when = true;
		flushSync();
		await settle();
		expect(load).toHaveBeenCalledTimes(2);
		expect(target.textContent).toContain('the palette');
	});

	it('preloads when the page is idle, but shows nothing until needed', async () => {
		const idle: Array<() => void> = [];
		vi.stubGlobal('requestIdleCallback', (cb: () => void) => idle.push(cb));
		vi.stubGlobal('cancelIdleCallback', vi.fn());
		const load = vi.fn<Load>(() => Promise.resolve({ default: Shown }));
		const props = host(load, { preload: true });
		expect(load).not.toHaveBeenCalled();
		idle.forEach((cb) => cb());
		await settle();
		expect(load).toHaveBeenCalledTimes(1);
		expect(target.textContent).not.toContain('the palette');
		props.when = true;
		flushSync();
		expect(target.textContent).toContain('the palette');
		expect(load).toHaveBeenCalledTimes(1);
	});

	it('a preload that fails stays quiet: nobody asked yet', async () => {
		const idle: Array<() => void> = [];
		vi.stubGlobal('requestIdleCallback', (cb: () => void) => idle.push(cb));
		vi.stubGlobal('cancelIdleCallback', vi.fn());
		const load = vi.fn<Load>().mockRejectedValueOnce(new TypeError('offline'));
		const onerror = vi.fn();
		host(load, { preload: true, onerror });
		idle.forEach((cb) => cb());
		await settle();
		expect(onerror).not.toHaveBeenCalled();
		expect(h.error).not.toHaveBeenCalled();
	});
});
