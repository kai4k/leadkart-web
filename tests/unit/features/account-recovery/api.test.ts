import { afterEach, describe, expect, it, vi } from 'vitest';
import { fake, fakeMember, fakePerson } from '../../../support/fake/vitest.ts';
import { TemporaryPasswordResponse } from '../../../../src/lib/api/generated/openapi-zod.ts';
import { changeMemberEmail, resetMemberPassword } from '#lib/features/users/api.ts';
import { changePersonEmail, resetPersonPassword } from '#lib/features/operator/people/api.ts';
import { changeEmailSchema } from '#lib/features/account-recovery/schemas.ts';

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe("a company admin changes a member's sign-in email (the owning gateway names the route)", () => {
	it('PUTs the address and answers the resource, or null on 204', async () => {
		const member = fakeMember({ email: 'new@example.in' });
		const fetchMock = vi
			.fn()
			.mockImplementationOnce(() => Promise.resolve(json(member)))
			.mockImplementationOnce(() => Promise.resolve(new Response(null, { status: 204 })));
		vi.stubGlobal('fetch', fetchMock);
		await expect(changeMemberEmail('m1', 'new@example.in')).resolves.toMatchObject({
			email: 'new@example.in'
		});
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/users/m1/email');
		expect(fetchMock.mock.calls[0]![1].method).toBe('PUT');
		expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ email: 'new@example.in' });
		await expect(changeMemberEmail('m1', 'new@example.in')).resolves.toBeNull();
	});
});

describe("LeadKart staff change a person's sign-in email (the platform person route)", () => {
	it('PUTs the address and answers the person', async () => {
		const person = fakePerson({ email: 'new@example.in' });
		const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json(person)));
		vi.stubGlobal('fetch', fetchMock);
		await expect(changePersonEmail('p1', 'new@example.in')).resolves.toMatchObject({
			email: 'new@example.in'
		});
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/platform/persons/p1/email');
		expect(fetchMock.mock.calls[0]![1].method).toBe('PUT');
	});
});

describe('an admin resets a password', () => {
	it('POSTs an empty body and answers the temporary password (member and person routes)', async () => {
		const answer = fake(TemporaryPasswordResponse);
		const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json(answer)));
		vi.stubGlobal('fetch', fetchMock);
		await expect(resetMemberPassword('m1')).resolves.toMatchObject(answer);
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/users/m1/password-resets');
		expect(fetchMock.mock.calls[0]![1].method).toBe('POST');
		await expect(resetPersonPassword('p1')).resolves.toMatchObject(answer);
		expect(fetchMock.mock.calls[1]![0]).toBe('/api/v1/platform/persons/p1/password-resets');
	});

	it('refuses an answer without a temporary password', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockImplementation(() => Promise.resolve(json({ must_change_password: true })))
		);
		await expect(resetMemberPassword('m1')).rejects.toThrow();
		await expect(resetPersonPassword('p1')).rejects.toThrow();
	});
});

describe('the change-email form', () => {
	it('trims the address and refuses one that is not an address', () => {
		expect(changeEmailSchema.safeParse({ email: '  a@b.in ' }).data).toEqual({ email: 'a@b.in' });
		expect(changeEmailSchema.safeParse({ email: 'not-an-address' }).success).toBe(false);
		expect(changeEmailSchema.safeParse({ email: '' }).success).toBe(false);
	});
});
