import { describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { openSurface } from '../helpers/surface-source.svelte.ts';

vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn() }));

describe('a form surface depends on `open` alone: a caller that rebuilds its props while open changes nothing', () => {
	it('a shown one-time result survives a rebuild of the props', async () => {
		const { state, surface, dispose } = openSurface();
		flushSync();
		await surface.submit(new SubmitEvent('submit'));
		flushSync();
		expect(surface.result).toEqual({ value: 'secret' });

		state.rev++;
		flushSync();
		expect(surface.result).toEqual({ value: 'secret' });
		dispose();
	});

	it('typed input survives a rebuild of the props', () => {
		const { state, surface, dispose } = openSurface();
		flushSync();
		surface.form.values.name = 'Someone else';
		flushSync();
		const key = surface.resetKey;

		state.rev++;
		flushSync();
		expect(surface.form.values.name).toBe('Someone else');
		expect(surface.dirty).toBe(true);
		expect(surface.resetKey).toBe(key);
		dispose();
	});

	it('closing still drops the result and what was typed', async () => {
		const { state, surface, dispose } = openSurface();
		flushSync();
		await surface.submit(new SubmitEvent('submit'));
		surface.form.values.name = 'Someone else';
		flushSync();
		state.open = false;
		flushSync();
		expect(surface.result).toBeNull();
		expect(surface.form.values.name).toBe('Asha');
		dispose();
	});
});
