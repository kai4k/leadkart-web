import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';
import { fake, fakeMember } from '../../../support/fake/vitest.ts';
import { TemporaryPasswordResponse } from '../../../../src/lib/api/generated/openapi-zod.ts';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
// Real mutation machinery against a real QueryClient; only the context lookup and the Svelte binding are replaced.
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
const toastMock = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast: toastMock }));
// the owning gateways' calls, handed to the shared mutations
const gw = vi.hoisted(() => ({ changeEmail: vi.fn(), resetPassword: vi.fn() }));

import {
	changeEmailMutation,
	resetPasswordMutation
} from '#lib/features/account-recovery/queries.ts';

type Row = MutationObserver<unknown, Error, never> & {
	reset: () => void;
	getCurrentResult: () => { isSuccess: boolean };
};

let invalidated: unknown[][];
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	invalidated = [];
	vi.spyOn(h.qc, 'invalidateQueries').mockImplementation((f) => {
		invalidated.push([...(f?.queryKey ?? [])]);
		return Promise.resolve();
	});
});

const target = {
	reach: 'company' as const,
	change: (id: string, email: string) => gw.changeEmail(id, email) as Promise<unknown>,
	reset: (id: string, membershipIds?: readonly string[]) => gw.resetPassword(id, membershipIds),
	detail: (id: string) => ['users', 'detail', id] as const,
	lists: () => [['users', 'list']] as const
};

describe('changing an email: the answer is the refetch (ADR 0074), 204 re-reads', () => {
	it('writes the account into its detail, re-reads the lists, and says so', async () => {
		const member = fakeMember({ email: 'new@example.in' });
		gw.changeEmail.mockResolvedValue(member);
		await (changeEmailMutation(target) as unknown as Row).mutate({
			id: 'm1',
			email: 'new@example.in'
		} as never);
		await vi.waitFor(() =>
			expect(toastMock.success).toHaveBeenCalledWith('Email changed', undefined)
		);
		expect(gw.changeEmail).toHaveBeenCalledWith('m1', 'new@example.in');
		expect(h.qc.getQueryData(['users', 'detail', 'm1'])).toEqual(member);
		expect(invalidated).toContainEqual(['users', 'list']);
	});

	it('answered 204 (null): the detail is invalidated instead', async () => {
		gw.changeEmail.mockResolvedValue(null);
		await (changeEmailMutation(target) as unknown as Row).mutate({
			id: 'm1',
			email: 'new@example.in'
		} as never);
		await vi.waitFor(() => expect(invalidated).toContainEqual(['users', 'detail', 'm1']));
		expect(h.qc.getQueryData(['users', 'detail', 'm1'])).toBeUndefined();
	});
});

describe('a password reset answers a one-time secret (ADR 0078)', () => {
	it('writes nothing into the cache, shows no toast, and the answer is not kept once let go', async () => {
		const answer = fake(TemporaryPasswordResponse, { temporary_password: 'one-time-secret-value' });
		gw.resetPassword.mockResolvedValue(answer);
		const m = resetPasswordMutation(target) as unknown as Row;
		m.mutate({ id: 'm1', membershipIds: ['m-a'] } as never);
		// the mutation has finished (onSuccess ran) before "no toast" means anything
		await vi.waitFor(() => expect(m.getCurrentResult().isSuccess).toBe(true));
		expect(gw.resetPassword).toHaveBeenCalledWith('m1', ['m-a']);
		expect(toastMock.success).not.toHaveBeenCalled();
		// the answer is in no query: only the dialog's own surface holds it
		expect(
			JSON.stringify(
				h.qc
					.getQueryCache()
					.getAll()
					.map((q) => q.state.data)
			)
		).not.toContain(answer.temporary_password);
		// the mutation is dropped at once when nothing observes it any more
		m.reset();
		await vi.waitFor(() =>
			expect(
				JSON.stringify(
					h.qc
						.getMutationCache()
						.getAll()
						.map((x) => x.state.data)
				)
			).not.toContain(answer.temporary_password)
		);
	});
});
