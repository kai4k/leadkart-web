import { afterEach, describe, expect, it, vi } from 'vitest';
import { fake, fakeMember, fakePerson } from '../../../support/fake/vitest.ts';
import {
	ReactivateUserResponse,
	TemporaryPasswordResponse
} from '../../../../src/lib/api/generated/openapi-zod.ts';
import { changeMemberEmail, reactivateUser, resetMemberPassword } from '#lib/features/users/api.ts';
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
		const answer = fake(TemporaryPasswordResponse, { temporary_password: 'Tmp-Reset-Value-456' });
		const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json(answer)));
		vi.stubGlobal('fetch', fetchMock);
		await expect(resetMemberPassword('m1')).resolves.toMatchObject({
			temporary_password: 'Tmp-Reset-Value-456'
		});
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/users/m1/password-resets');
		expect(fetchMock.mock.calls[0]![1].method).toBe('POST');
		await expect(resetPersonPassword('p1')).resolves.toMatchObject({
			temporary_password: 'Tmp-Reset-Value-456'
		});
		expect(fetchMock.mock.calls[1]![0]).toBe('/api/v1/platform/persons/p1/password-resets');
		expect(JSON.parse(fetchMock.mock.calls[1]![1].body)).toEqual({});
	});

	// a login is (company, email) (ADR 0079 amendment, 2026-12-09): staff reset the ticked companies' logins
	it('LeadKart staff send the ticked companies as membership_ids', async () => {
		const fetchMock = vi
			.fn()
			.mockImplementation(() => Promise.resolve(json(fake(TemporaryPasswordResponse))));
		vi.stubGlobal('fetch', fetchMock);
		await resetPersonPassword('p1', ['m-a', 'm-b']);
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/platform/persons/p1/password-resets');
		expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({
			membership_ids: ['m-a', 'm-b']
		});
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

// re-review 2 RR2-C1: reactivation answers 201 {temporary_password}, not the member (every member gets one since
// the ADR 0079 amendment of 2026-12-09)
describe('an admin reactivates a member', () => {
	it('POSTs an empty body (no command id: Go ignores one) and answers the temporary password', async () => {
		const answer = fake(ReactivateUserResponse, {
			temporary_password: 'Tmp-Secret-Value-123'
		});
		const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json(answer, 201)));
		vi.stubGlobal('fetch', fetchMock);
		await expect(reactivateUser('m1')).resolves.toMatchObject({
			temporary_password: 'Tmp-Secret-Value-123'
		});
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/users/m1/reactivate');
		expect(fetchMock.mock.calls[0]![1].method).toBe('POST');
		expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({});
		// the client builds a Headers instance: read it as one (a stringified Headers is always "{}")
		const sent = new Headers(fetchMock.mock.calls[0]![1].headers);
		expect(sent.get('content-type')).toBe('application/json');
		expect(sent.has('x-command-id')).toBe(false);
	});

	it('refuses an answer without a temporary password: every reactivated member gets one', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({}, 201)));
		await expect(reactivateUser('m1')).rejects.toThrow();
	});

	it('refuses an answer that is a member, not a temporary password', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockImplementation(() => Promise.resolve(json(fakeMember(), 200)))
		);
		await expect(reactivateUser('m1')).rejects.toThrow();
	});
});

describe('the change-email form', () => {
	it('trims the address and refuses one that is not an address', () => {
		expect(changeEmailSchema.safeParse({ email: '  a@b.in ' }).data).toEqual({ email: 'a@b.in' });
		expect(changeEmailSchema.safeParse({ email: 'not-an-address' }).success).toBe(false);
		expect(changeEmailSchema.safeParse({ email: '' }).success).toBe(false);
	});
});
