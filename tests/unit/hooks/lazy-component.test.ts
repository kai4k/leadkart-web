import { describe, expect, it, vi } from 'vitest';
import { createLazyComponent } from '#lib/hooks/use-lazy-component.svelte.ts';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('createLazyComponent', () => {
	it('loads nothing until asked, then once, and holds the component when it arrives', async () => {
		const component = () => 'the palette';
		const loader = vi.fn(() => Promise.resolve({ default: component }));
		const lazy = createLazyComponent(loader);
		expect(loader).not.toHaveBeenCalled();
		expect(lazy.current).toBeUndefined();

		lazy.load();
		lazy.load();
		await settle();
		expect(loader).toHaveBeenCalledTimes(1);
		expect(lazy.current).toBe(component);
		lazy.load();
		expect(loader).toHaveBeenCalledTimes(1);
	});

	it('forgets a failed load, so the next one tries again (offline, a replaced chunk)', async () => {
		const component = () => 'the inbox';
		const loader = vi
			.fn<() => Promise<{ default: typeof component }>>()
			.mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module'))
			.mockResolvedValueOnce({ default: component });
		const lazy = createLazyComponent(loader);

		lazy.load();
		await settle();
		expect(lazy.current).toBeUndefined();

		lazy.load();
		await settle();
		expect(loader).toHaveBeenCalledTimes(2);
		expect(lazy.current).toBe(component);
	});
});
