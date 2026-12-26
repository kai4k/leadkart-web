/** The same rule with Svelte's real effects: the row helper sees a reactive record change on its own. */
import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { createRowSubmit } from '#lib/api/command-submit.ts';

describe('createRowSubmit', () => {
	it('drops the id when the record the screen reads moves on', async () => {
		let active = $state(true);
		const mutateAsync = vi.fn((_p: { id: string; commandId: string }) =>
			Promise.reject(new Error('lost'))
		);
		let toggle!: ReturnType<typeof createRowSubmit<{ id: string; commandId: string }, never>>;
		const stop = $effect.root(() => {
			toggle = createRowSubmit({ mutateAsync }, () => ({ active }));
		});
		const press = async () => {
			await toggle({ id: 's' }).catch(() => undefined);
			flushSync();
		};
		await press();
		await press();
		for (const next of [false, true]) {
			active = next;
			flushSync();
		}
		await press();
		stop();
		const [a, b, c] = mutateAsync.mock.calls.map(([p]) => p.commandId);
		expect(b).toBe(a);
		expect(c).not.toBe(a);
	});
});
