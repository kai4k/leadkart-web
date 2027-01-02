/**
 * An admin records a member's date of joining and employment type. Go replaces both, so the dialog starts from what
 * the member has and sends both back.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
const gw = vi.hoisted(() => ({ setMemberEmployment: vi.fn() }));
vi.mock('#lib/features/users/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/users/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { createQueryClient } from '#lib/api/query-client.ts';
import MemberEmploymentDialog from '#lib/features/users/components/MemberEmploymentDialog.svelte';
import { fakeProfiledMember } from '../../support/profiled-member-fake.ts';

const ID = '00000000-0000-4000-8000-000000000001';

let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

describe('MemberEmploymentDialog', () => {
	it('saves what the member already has, both fields together', async () => {
		gw.setMemberEmployment.mockResolvedValue(null);
		const member = fakeProfiledMember({
			membership_id: ID,
			joined_on: '2025-04-01',
			employment_type: 'contract'
		});
		component = mount(MemberEmploymentDialog, {
			target: document.body,
			props: { open: true, onOpenChange: vi.fn(), member }
		});
		flushSync();
		document.querySelector<HTMLFormElement>('#member-employment-form')!.requestSubmit();
		await vi.waitFor(() =>
			expect(gw.setMemberEmployment).toHaveBeenCalledWith(ID, {
				joined_on: '2025-04-01',
				employment_type: 'contract'
			})
		);
	});
});
