/**
 * ADR 0076 G4d: moving a member under a new manager can carry a reason (up to 500 characters) that Go stores
 * with the reporting-history row. The reason field appears only when the manager actually changes; a 422
 * `reason_invalid_characters` is shown in the drawer, never lost.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	// what the directory search (`GET /users?q=`, the manager picker) answers
	directory: [] as unknown[]
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: () => ({
				get data() {
					return { items: h.directory, has_more: false };
				},
				isFetching: false,
				isError: false
			})
		}
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
vi.mock('#lib/api/capabilities-refresh.ts', () => ({ refreshCapabilities: vi.fn() }));
const gw = vi.hoisted(() => ({ assignManager: vi.fn(), removeManager: vi.fn() }));
vi.mock('#lib/features/users/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/users/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { ApiError } from '#lib/api/api-errors.ts';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { comboboxTrigger, pickComboboxOption, searchCombobox } from '../helpers/combobox.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import ManagerSelectorDrawer from '#lib/features/users/components/ManagerSelectorDrawer.svelte';
import type { UserDto } from '#lib/features/users/types.ts';
import { fakeMember, fakeRole } from '../../support/fake/vitest.ts';

const member = (id: string, name: string, over: Partial<UserDto> = {}): UserDto =>
	fakeMember(
		{ membership_id: id, first_name: name, last_name: 'Test', status: 'active', ...over },
		{ include: [], lenient: true }
	) as UserDto;

const level = (id: string, hierarchy_level: number) =>
	fakeRole({ id, hierarchy_level }, { include: [], lenient: true });
const SENIOR = level('role-senior', 10);
const JUNIOR = level('role-junior', 50);
const BOSS = member('00000000-0000-4000-8000-0000000000b0', 'Boss', { role_ids: [SENIOR.id] });
const NEW_BOSS = member('00000000-0000-4000-8000-0000000000b1', 'Newboss', {
	role_ids: [SENIOR.id]
});
const REPORT = member('00000000-0000-4000-8000-0000000000c1', 'Ravi', {
	reports_to: BOSS.membership_id,
	role_ids: [JUNIOR.id]
});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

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

function open() {
	h.directory = [BOSS, NEW_BOSS, REPORT];
	const props = reactiveProps<ComponentProps<typeof ManagerSelectorDrawer>>({
		open: true,
		onOpenChange: vi.fn(),
		user: REPORT,
		currentManager: { display_name: 'Boss Test', status: 'active' },
		roleList: [SENIOR, JUNIOR]
	});
	component = mount(ManagerSelectorDrawer, { target, props });
	flushSync();
}
const reason = () => document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]');
// the picker searches the directory as the person types, then they pick the new manager
const choose = async () => {
	await searchCombobox(comboboxTrigger('Reports to'), 'Newb');
	await pickComboboxOption('Newboss Test');
};
const submit = () => {
	document.querySelector<HTMLFormElement>('#manager-form')!.requestSubmit();
	flushSync();
};

describe('ManagerSelectorDrawer reason', () => {
	it('asks for a reason only once the manager is changed', async () => {
		open();
		expect(reason()).toBeNull();
		await choose();
		expect(reason()).not.toBeNull();
	});

	it('sends the typed reason with the new manager', async () => {
		gw.assignManager.mockResolvedValue(null);
		open();
		await choose();
		reason()!.value = 'Reorg of the north team';
		reason()!.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		submit();
		await vi.waitFor(() => expect(gw.assignManager).toHaveBeenCalledTimes(1));
		expect(gw.assignManager).toHaveBeenCalledWith(REPORT.membership_id, {
			manager_id: NEW_BOSS.membership_id,
			reason: 'Reorg of the north team'
		});
	});

	it('no reason typed sends none', async () => {
		gw.assignManager.mockResolvedValue(null);
		open();
		await choose();
		submit();
		await vi.waitFor(() => expect(gw.assignManager).toHaveBeenCalledTimes(1));
		expect(gw.assignManager.mock.calls[0]![1]).toEqual({
			manager_id: NEW_BOSS.membership_id,
			reason: undefined
		});
	});

	it('a 422 reason_invalid_characters stays in the drawer with its plain copy', async () => {
		gw.assignManager.mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status: 422 }), {
				error: 'reason_invalid_characters'
			})
		);
		open();
		await choose();
		submit();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain("characters that can't be saved")
		);
	});
});
