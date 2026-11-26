import { afterEach, describe, expect, it, vi } from 'vitest';
import { globalSuspend, liftGlobalSuspension } from '#lib/features/operator/people/api.ts';

afterEach(() => vi.unstubAllGlobals());

const person = {
	id: '00000000-0000-4000-8000-000000000001',
	email: 'a@b.co',
	first_name: 'Asha',
	last_name: 'Rao',
	is_active: true,
	is_globally_suspended: true,
	created_at: '2026-01-01T00:00:00Z'
};

// ADR 0074: the write answers the person as GET returns it, or 204 when the caller cannot read it
describe.each([
	['globalSuspend', () => globalSuspend('p1', { reason: 'fraud' }), 'global-suspend'],
	['liftGlobalSuspension', () => liftGlobalSuspension('p1'), 'lift-global-suspension']
])('%s', (_name, call, route) => {
	it('200: the person, parsed (an absent suspension reason reads as empty)', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(JSON.stringify(person), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);
		vi.stubGlobal('fetch', fetchMock);
		await expect(call()).resolves.toMatchObject({ id: person.id, global_suspension_reason: '' });
		expect(fetchMock.mock.calls[0]![0]).toBe(`/api/v1/platform/persons/p1/${route}`);
	});
	it('204: null, not a SchemaError', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
		await expect(call()).resolves.toBeNull();
	});
});
