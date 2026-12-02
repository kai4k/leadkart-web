/**
 * The targets gateway: Go's paths and query, the member filter, the month and quarter saves (ADR 0074: the board as
 * GET returns it, or 204 which is `null`), and the history read parsed by its schema.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SalesTargetVersion } from '#lib/api/generated/index.ts';
import { getBoard, getHistory, saveMonth, saveMonths } from '#lib/features/targets/api.ts';
import { targetHistorySchema, targetsBoardSchema } from '#lib/features/targets/schemas.ts';
import { fake } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const M = '00000000-0000-4000-8000-0000000000a1';

function answer(body: unknown, status = 200) {
	const fetchMock = vi.fn().mockImplementation(() =>
		Promise.resolve(
			status === 204
				? new Response(null, { status })
				: new Response(JSON.stringify(body), {
						status,
						headers: { 'content-type': 'application/json' }
					})
		)
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const urlOf = (f: ReturnType<typeof answer>) => String(f.mock.calls[0]![0]);
const initOf = (f: ReturnType<typeof answer>) => f.mock.calls[0]![1] as RequestInit;

describe('the board read', () => {
	it('asks for the range and parses the board', async () => {
		const f = answer(fake(targetsBoardSchema, { from: '2026-10', to: '2026-12', basis: 'billed' }));
		const board = await getBoard('2026-10', '2026-12');
		expect(urlOf(f)).toBe('/api/v1/sales-targets?from=2026-10&to=2026-12');
		expect(board).toMatchObject({ from: '2026-10', to: '2026-12', basis: 'billed' });
	});

	it('onlyMe narrows the read to the caller (member=me)', async () => {
		const f = answer(fake(targetsBoardSchema));
		await getBoard('2026-11', '2026-11', { onlyMe: true });
		expect(urlOf(f)).toBe('/api/v1/sales-targets?from=2026-11&to=2026-11&member=me');
	});

	it('a board that breaks the contract is a schema error, never a half board', async () => {
		answer({ basis: 'billed' });
		await expect(getBoard('2026-11', '2026-11')).rejects.toThrow();
	});
});

describe('the month save', () => {
	const body = { plans: [{ membership_id: M, value_paise: 5_000_000, expected_version: 2 }] };

	it('PUTs the plans to the month and answers the board', async () => {
		const f = answer(fake(targetsBoardSchema, { from: '2026-11', to: '2026-11' }));
		await expect(saveMonth('2026-11', body)).resolves.toMatchObject({ from: '2026-11' });
		expect(urlOf(f)).toBe('/api/v1/sales-targets/2026-11');
		expect(initOf(f).method).toBe('PUT');
		expect(JSON.parse(String(initOf(f).body))).toEqual(body);
	});

	it('204: the caller may write but not read, so null', async () => {
		answer(null, 204);
		await expect(saveMonth('2026-11', body)).resolves.toBeNull();
	});
});

describe('the quarter save', () => {
	it('PUTs every month in one call to the collection', async () => {
		const body = {
			plans: [
				{ period: '2026-11', membership_id: M, value_paise: 1_000_000, expected_version: 1 },
				{ period: '2026-12', membership_id: M, value_paise: 1_000_001, expected_version: 0 }
			]
		};
		const f = answer(fake(targetsBoardSchema, { from: '2026-11', to: '2026-12' }));
		await expect(saveMonths(body)).resolves.toMatchObject({ to: '2026-12' });
		expect(urlOf(f)).toBe('/api/v1/sales-targets');
		expect(JSON.parse(String(initOf(f).body))).toEqual(body);
	});

	it('204 is null', async () => {
		answer(null, 204);
		await expect(saveMonths({ plans: [] })).resolves.toBeNull();
	});
});

describe('the history read', () => {
	it('reads one member-month, newest first as Go sends it', async () => {
		const history = fake(targetHistorySchema, {
			versions: [
				fake(SalesTargetVersion, { version: 2, value_paise: 7_000_000 }),
				fake(SalesTargetVersion, { version: 1, value_paise: null })
			]
		});
		const f = answer(history);
		const got = await getHistory(M, '2026-11');
		expect(urlOf(f)).toBe(`/api/v1/sales-targets/${M}/2026-11/history`);
		expect(got.versions.map((v) => v.version)).toEqual([2, 1]);
		expect(got.versions[1]!.value_paise).toBeNull();
	});

	it('encodes a segment that is not a plain id', async () => {
		const f = answer(fake(targetHistorySchema));
		await getHistory('a/b', '2026-11');
		expect(urlOf(f)).toContain('/sales-targets/a%2Fb/2026-11/history');
	});
});
