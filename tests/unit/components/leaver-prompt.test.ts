/**
 * ADR 0076 L1/L8: deactivation is never blocked by what the leaver manages; once it is done the page is told
 * (so it can offer to move the reports). A refused deactivation offers nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		// the dialog's reads (the preview, the names) have nothing to say here
		{ createQuery: () => ({ data: undefined }) }
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
vi.mock('#lib/features/auth/index.ts', async () => ({
	displayName: (u: { first_name: string }) => u.first_name,
	ACTION: (await import('#lib/features/auth/permissions.ts')).ACTION,
	session: { canAny: () => perms.mayAssign }
}));
const perms = vi.hoisted(() => ({ mayAssign: true }));
const gw = vi.hoisted(() => ({ deactivateUser: vi.fn() }));
vi.mock('#lib/features/users/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/users/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { ApiError } from '#lib/api/errors.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import DeactivateUserDialog from '#lib/features/users/components/DeactivateUserDialog.svelte';
import { quiet, shown, until } from '../helpers/wait.ts';
import type { UserDto } from '#lib/features/users/types.ts';

const LEAVER = { membership_id: 'm-leaver', first_name: 'Leaver', status: 'active' } as UserDto;

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const onDeactivated = vi.fn();

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

async function deactivate() {
	component = mount(DeactivateUserDialog, {
		target,
		props: { open: true, user: LEAVER, onOpenChange: vi.fn(), onDeactivated }
	});
	const box = await shown<HTMLTextAreaElement>('textarea[name="reason"]');
	box.value = 'Resigned';
	box.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
	[...document.querySelectorAll<HTMLButtonElement>('[data-slot="dialog-footer"] button')]
		.find((b) => b.textContent?.trim() === 'Deactivate')!
		.click();
	flushSync();
}

describe('DeactivateUserDialog -> the leaver prompt', () => {
	it('tells the page once the member is deactivated, with that member', async () => {
		gw.deactivateUser.mockResolvedValue({ ...LEAVER, status: 'inactive' });
		await deactivate();
		await vi.waitFor(() => expect(onDeactivated).toHaveBeenCalledTimes(1));
		expect(onDeactivated).toHaveBeenCalledWith(LEAVER);
		expect(gw.deactivateUser).toHaveBeenCalledWith('m-leaver', {
			reason: 'Resigned',
			handover: { work: { to: 'manager' } }
		});
	});

	it('offers "Someone else" only to a caller who may search the receiver (LVR-I9)', () => {
		const offered = () => (document.body.textContent ?? '').includes('Someone else');
		perms.mayAssign = true;
		component = mount(DeactivateUserDialog, {
			target,
			props: { open: true, user: LEAVER, onOpenChange: vi.fn() }
		});
		flushSync();
		expect(offered()).toBe(true);
		unmount(component);
		perms.mayAssign = false;
		component = mount(DeactivateUserDialog, {
			target,
			props: { open: true, user: LEAVER, onOpenChange: vi.fn() }
		});
		flushSync();
		expect(offered()).toBe(false);
		perms.mayAssign = true;
	});

	it('a refused deactivation offers nothing', async () => {
		gw.deactivateUser.mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status: 403 }), { error: 'insufficient_rank' })
		);
		await deactivate();
		await until(() => expect(gw.deactivateUser).toHaveBeenCalledTimes(1));
		await quiet();
		expect(onDeactivated).not.toHaveBeenCalled();
	});
});
