/**
 * The names cache is per id: a screen that grows asks only for the ids it has not seen, an id Go does not know is not
 * asked twice, and a stale entry is asked again (final review I-4).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';
import { resolveMemberNames, usersKeys } from '#lib/features/users/queries.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const name = (n: number, active = true) => ({
	id: U(n),
	display_name: `Member ${n}`,
	status: active ? ('active' as const) : ('left' as const)
});

function stubNames(known: number[]) {
	const f = vi.fn().mockImplementation((input: string) => {
		const ids = new URL(input, 'http://x').searchParams.get('ids')!.split(',');
		const names = ids
			.filter((id) => known.some((n) => U(n) === id))
			.map((id) => name(Number(id.slice(-12))));
		return Promise.resolve(
			new Response(JSON.stringify({ names }), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);
	});
	vi.stubGlobal('fetch', f);
	return f;
}
const asked = (f: ReturnType<typeof vi.fn>, i: number) =>
	new URL(String(f.mock.calls[i]![0]), 'http://x').searchParams.get('ids')!.split(',');

describe('resolveMemberNames', () => {
	it('asks only for the ids it has not cached', async () => {
		const qc = new QueryClient();
		const f = stubNames([1, 2, 3]);
		await resolveMemberNames(qc, [U(1), U(2)]);
		const out = await resolveMemberNames(qc, [U(1), U(2), U(3)]);
		expect(f).toHaveBeenCalledTimes(2);
		expect(asked(f, 1)).toEqual([U(3)]);
		expect([...out.keys()].sort()).toEqual([U(1), U(2), U(3)]);
	});

	it('does not ask again for an id Go does not know', async () => {
		const qc = new QueryClient();
		const f = stubNames([1]);
		await resolveMemberNames(qc, [U(1), U(9)]);
		const out = await resolveMemberNames(qc, [U(1), U(9)]);
		expect(f).toHaveBeenCalledTimes(1);
		expect(out.has(U(9))).toBe(false);
		expect(qc.getQueryData(usersKeys.name(U(9)))).toBeNull();
	});

	it('asks again for an entry a status change invalidated', async () => {
		const qc = new QueryClient();
		const f = stubNames([1]);
		await resolveMemberNames(qc, [U(1)]);
		await qc.invalidateQueries({ queryKey: usersKeys.names() });
		await resolveMemberNames(qc, [U(1)]);
		expect(f).toHaveBeenCalledTimes(2);
	});

	it('is no call when everything is cached', async () => {
		const qc = new QueryClient();
		const f = stubNames([1]);
		await resolveMemberNames(qc, [U(1)]);
		await resolveMemberNames(qc, [U(1)]);
		expect(f).toHaveBeenCalledTimes(1);
	});
});
