/** One command id per intent: the same id while the request is the same, dropped only after a 2xx. */
import { describe, expect, it } from 'vitest';
import { createCommandIds } from '#lib/utils/command-ids.ts';

describe('createCommandIds', () => {
	it('gives the same id for the same key, a new id for another key', () => {
		const ids = createCommandIds();
		expect(ids.of('a')).toBe(ids.of('a'));
		expect(ids.of('b')).not.toBe(ids.of('a'));
	});

	it('keeps the id after a failure, so the same request sent again is the same command', async () => {
		const ids = createCommandIds();
		const seen: string[] = [];
		await expect(
			ids.run('a', (id) => {
				seen.push(id);
				return Promise.reject(new Error('502'));
			})
		).rejects.toThrow('502');
		await expect(
			ids.run('a', (id) => {
				seen.push(id);
				return Promise.reject(new Error('timeout'));
			})
		).rejects.toThrow('timeout');
		expect(new Set(seen).size).toBe(1);
	});

	it('drops the id after a success: the next time is a new command', async () => {
		const ids = createCommandIds();
		const first = await ids.run('a', (id) => Promise.resolve(id));
		const second = await ids.run('a', (id) => Promise.resolve(id));
		expect(second).not.toBe(first);
	});
});
