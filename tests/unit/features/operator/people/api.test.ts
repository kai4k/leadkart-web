import { afterEach, describe, expect, it, vi } from 'vitest';
import { getPerson, listPersonMemberships } from '#lib/features/operator/people/api.ts';
import { fakePerson } from '../../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const PERSON_ID = '11111111-1111-4111-8111-111111111111';

function answer(body: unknown) {
	const fetchMock = vi.fn().mockResolvedValue(
		new Response(JSON.stringify(body), {
			status: 200,
			headers: { 'content-type': 'application/json' }
		})
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

describe('operator people gateway: typed reads', () => {
	it("reads a person from Go's /v1/platform/persons/{id}", async () => {
		const fetchMock = answer(
			fakePerson({
				id: PERSON_ID,
				email: 'meera.iyer@sunrisepharma.in',
				first_name: 'Meera',
				last_name: 'Iyer'
			})
		);
		const person = await getPerson(PERSON_ID);
		expect(fetchMock.mock.calls[0]![0]).toBe(`/api/v1/platform/persons/${PERSON_ID}`);
		expect(person.id).toBe(PERSON_ID);
		// the omitted suspension reason reads as ''
		expect(person.global_suspension_reason).toBe('');
	});

	it('a person that drifted from the contract is a schema error, not a half-read object', async () => {
		answer({ id: PERSON_ID });
		await expect(getPerson(PERSON_ID)).rejects.toThrow();
	});

	it("reads a person's memberships from /memberships", async () => {
		const fetchMock = answer({ memberships: [], has_more: false });
		const res = await listPersonMemberships(PERSON_ID);
		expect(fetchMock.mock.calls[0]![0]).toBe(`/api/v1/platform/persons/${PERSON_ID}/memberships`);
		expect(res.memberships).toEqual([]);
	});
});
