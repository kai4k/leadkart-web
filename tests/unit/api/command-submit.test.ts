/**
 * One submit sequence for every money write: the command id is held per payload, kept while the write has not answered,
 * and renewed once it has. A component calls `submit(payload)` and never touches an id.
 */
import { describe, expect, it, vi } from 'vitest';
import { createCommandSubmit } from '#lib/api/command-submit.ts';

const mutation = (answer: () => Promise<unknown> = () => Promise.resolve('ok')) => {
	const mutateAsync = vi.fn((_p: { req: { n: number }; commandId: string }) => answer());
	return { mutateAsync };
};

describe('createCommandSubmit', () => {
	it('sends the payload with a command id', async () => {
		const m = mutation();
		const submit = createCommandSubmit(m);
		await submit({ req: { n: 1 } });
		expect(m.mutateAsync).toHaveBeenCalledWith({
			req: { n: 1 },
			commandId: expect.stringMatching(/^[0-9a-f-]{36}$/)
		});
	});

	it('answers what the mutation answered', async () => {
		const submit = createCommandSubmit(mutation(() => Promise.resolve({ id: 'x' })));
		expect(await submit({ req: { n: 1 } })).toEqual({ id: 'x' });
	});

	it('keeps the id of a submit that failed, so a press sent again asks once', async () => {
		const m = mutation(() => Promise.reject(new Error('network')));
		const submit = createCommandSubmit(m);
		await expect(submit({ req: { n: 1 } })).rejects.toThrow('network');
		await expect(submit({ req: { n: 1 } })).rejects.toThrow('network');
		const [a, b] = m.mutateAsync.mock.calls.map(([p]) => p.commandId);
		expect(a).toBe(b);
	});

	it('gives the next submit after an answer a new id', async () => {
		const m = mutation();
		const submit = createCommandSubmit(m);
		await submit({ req: { n: 1 } });
		await submit({ req: { n: 1 } });
		const [a, b] = m.mutateAsync.mock.calls.map(([p]) => p.commandId);
		expect(a).not.toBe(b);
	});

	it('gives a changed payload a new id, even after a failure', async () => {
		const m = mutation(() => Promise.reject(new Error('x')));
		const submit = createCommandSubmit(m);
		await submit({ req: { n: 1 } }).catch(() => undefined);
		await submit({ req: { n: 2 } }).catch(() => undefined);
		const [a, b] = m.mutateAsync.mock.calls.map(([p]) => p.commandId);
		expect(a).not.toBe(b);
	});
});
