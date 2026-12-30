/**
 * One command id per intent: kept while the write has not succeeded and its form is open, renewed after. A component
 * calls `submit(payload)` and never touches an id.
 */
import { describe, expect, it, vi } from 'vitest';
import { createCommandSubmit, createRowSubmit } from '#lib/api/command-submit.ts';
import { ApiError } from '#lib/api/api-errors.ts';

// the surface's effect, run by hand
const surface = vi.hoisted(() => ({ rerun: () => {} }));
vi.mock('#lib/hooks/use-reset-on-change.svelte.ts', () => ({
	useResetOnChange: (_source: unknown, m: { reset: () => void }) => {
		surface.rerun = () => m.reset();
		m.reset();
	}
}));

const mutation = (answer: () => Promise<unknown> = () => Promise.resolve('ok')) => {
	const mutateAsync = vi.fn((_p: { req: { n: number }; commandId: string }) => answer());
	return { mutateAsync };
};

describe('createCommandSubmit', () => {
	it('sends the payload with a command id', async () => {
		const m = mutation();
		const submit = createRowSubmit(m, null);
		await submit({ req: { n: 1 } });
		expect(m.mutateAsync).toHaveBeenCalledWith({
			req: { n: 1 },
			commandId: expect.stringMatching(/^[0-9a-f-]{36}$/)
		});
	});

	it('answers what the mutation answered', async () => {
		const submit = createRowSubmit(
			mutation(() => Promise.resolve({ id: 'x' })),
			null
		);
		expect(await submit({ req: { n: 1 } })).toEqual({ id: 'x' });
	});

	it('keeps the id of a submit that failed, so a press sent again asks once', async () => {
		const m = mutation(() => Promise.reject(new Error('network')));
		const submit = createRowSubmit(m, null);
		await expect(submit({ req: { n: 1 } })).rejects.toThrow('network');
		await expect(submit({ req: { n: 1 } })).rejects.toThrow('network');
		const [a, b] = m.mutateAsync.mock.calls.map(([p]) => p.commandId);
		expect(a).toBe(b);
	});

	it('gives the next submit after an answer a new id', async () => {
		const m = mutation();
		const submit = createRowSubmit(m, null);
		await submit({ req: { n: 1 } });
		await submit({ req: { n: 1 } });
		const [a, b] = m.mutateAsync.mock.calls.map(([p]) => p.commandId);
		expect(a).not.toBe(b);
	});

	it('keeps the id of the open intent when the payload changes after a failure', async () => {
		const m = mutation(() => Promise.reject(new Error('x')));
		const submit = createRowSubmit(m, null);
		await submit({ req: { n: 1 } }).catch(() => undefined);
		await submit({ req: { n: 2 } }).catch(() => undefined);
		const [a, b] = m.mutateAsync.mock.calls.map(([p]) => p.commandId);
		expect(a).toBe(b);
	});

	it('gives each row its own id', async () => {
		const m = mutation(() => Promise.reject(new Error('x')));
		const submit = createRowSubmit(m, null);
		await submit({ req: { n: 1 } }, 'row-1').catch(() => undefined);
		await submit({ req: { n: 1 } }, 'row-2').catch(() => undefined);
		const [a, b] = m.mutateAsync.mock.calls.map(([p]) => p.commandId);
		expect(a).not.toBe(b);
	});

	it.each(['idempotency.already_applied', 'idempotency.key_reuse'])(
		'a row action is over after %s; an open form keeps its id',
		async (code) => {
			const rejecting = () => mutation(() => Promise.reject(new ApiError(409, undefined, code)));
			const row = rejecting();
			const form = rejecting();
			const rowSubmit = createRowSubmit(row, null);
			const formSubmit = createCommandSubmit(form, () => true);
			for (const submit of [rowSubmit, rowSubmit, formSubmit, formSubmit])
				await submit({ req: { n: 1 } }).catch(() => undefined);
			const ids = (m: typeof row) => m.mutateAsync.mock.calls.map(([p]) => p.commandId);
			expect(ids(row)[1]).not.toBe(ids(row)[0]);
			expect(ids(form)[1]).toBe(ids(form)[0]);
		}
	);

	it('a closed or changed form starts a new intent; a re-read of the same surface does not', async () => {
		const m = mutation(() => Promise.reject(new Error('x')));
		let open = true;
		const submit = createCommandSubmit(m, () => open);
		const send = () => submit({ req: { n: 1 } }).catch(() => undefined);
		surface.rerun();
		await send();
		surface.rerun();
		await send();
		open = false;
		surface.rerun();
		await send();
		const [a, b, c] = m.mutateAsync.mock.calls.map(([p]) => p.commandId);
		expect(b).toBe(a);
		expect(c).not.toBe(b);
	});

	it('a row action is a new intent once the screen has read the record in another state', async () => {
		// pause is saved but its answer is lost; the screen reads it paused, resume succeeds, pause again
		const series = { id: 's', active: true };
		let lost = true;
		const m = mutation(() => (lost ? Promise.reject(new Error('lost')) : Promise.resolve('ok')));
		const toggle = createRowSubmit(m, () => series);
		const press = async () => {
			await toggle({ req: { n: 1 } }, 's').catch(() => undefined);
			surface.rerun();
		};
		await press();
		await press(); // nothing changed: the same command
		series.active = false;
		surface.rerun();
		lost = false;
		await press(); // resume
		series.active = true;
		surface.rerun();
		await press(); // pause again
		const [pause, retried, , again] = m.mutateAsync.mock.calls.map(([p]) => p.commandId);
		expect(retried).toBe(pause);
		expect(again).not.toBe(pause);
	});
});
