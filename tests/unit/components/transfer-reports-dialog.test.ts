/**
 * ADR 0076 L8: moving a leaver's reports. The dialog defaults to the leaver's own manager (Go's effective
 * manager, by omitting manager_id), asks for a reason, names every report that could not move, and shows a
 * 422 inline. Deactivation itself is never touched here.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	/** What `GET /users?reports_to=` answers: the leaver's direct reports, any status. */
	reports: [] as unknown[],
	/** What the directory search (`GET /users?q=`, the new-manager picker) answers. */
	directory: [] as unknown[]
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (options: () => { queryKey: readonly unknown[] }) => ({
				get data() {
					const key = options().queryKey;
					if (key.includes('search')) return { items: h.directory, has_more: false };
					return key[3] && 'reports_to' in (key[3] as object) ? h.reports : undefined;
				},
				isPending: false,
				isFetching: false,
				isError: false
			})
		}
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
vi.mock('#lib/api/capabilities-refresh.ts', () => ({ refreshCapabilities: vi.fn() }));
const gw = vi.hoisted(() => ({ transferReports: vi.fn() }));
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
import {
	comboboxOptions,
	comboboxTrigger,
	pickComboboxOption,
	searchCombobox
} from '../helpers/combobox.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import TransferReportsDialog from '#lib/features/users/components/TransferReportsDialog.svelte';
import type { UserDto } from '#lib/features/users/types.ts';
import { fake, fakeMember } from '../../support/fake/vitest.ts';
import { TransferReportsResponse } from '../../../src/lib/api/generated/openapi-zod.ts';

const member = (id: string, name: string, over: Partial<UserDto> = {}): UserDto =>
	fakeMember(
		{ membership_id: id, first_name: name, last_name: 'Test', status: 'active', ...over },
		{ include: [], lenient: true }
	) as UserDto;
const transferred = (
	moved: string[],
	skipped: Array<{
		user_id: string;
		code: 'manager_not_eligible' | 'insufficient_rank' | 'forbidden';
	}> = []
) => fake(TransferReportsResponse, { moved, skipped }, { lenient: true });

const BOSS = member('00000000-0000-4000-8000-0000000000b0', 'Boss');
const LEAVER = member('00000000-0000-4000-8000-0000000000a0', 'Leaver', {
	status: 'left',
	reports_to: BOSS.membership_id
});
const R1 = member('00000000-0000-4000-8000-0000000000c1', 'Ravi', {
	reports_to: LEAVER.membership_id
});
const R2 = member('00000000-0000-4000-8000-0000000000c2', 'Sana', {
	reports_to: LEAVER.membership_id
});
const OTHER = member('00000000-0000-4000-8000-0000000000d0', 'Other');
const ROSTER = [BOSS, LEAVER, R1, R2, OTHER];

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const onOpenChange = vi.fn();

beforeEach(() => {
	vi.clearAllMocks();
	h.reports = [R1, R2];
	// Go's directory answers everyone the text matches; the picker offers the active members but the leaver
	h.directory = ROSTER;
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

function open(extra: Partial<ComponentProps<typeof TransferReportsDialog>> = {}) {
	const props = reactiveProps<ComponentProps<typeof TransferReportsDialog>>({
		open: true,
		onOpenChange,
		user: LEAVER,
		manager: { display_name: 'Boss Test', status: 'active' },
		...extra
	});
	component = mount(TransferReportsDialog, { target, props });
	flushSync();
}
const field = () => comboboxTrigger('New manager');
const reason = () => document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
const type = (el: HTMLTextAreaElement, value: string) => {
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};
const submit = () => {
	document.querySelector<HTMLFormElement>('#transfer-reports-form')!.requestSubmit();
	flushSync();
};

describe('TransferReportsDialog', () => {
	it('names how many people report to the leaver and defaults to their own manager', () => {
		open();
		expect(document.body.textContent).toContain('2 people report to Leaver Test');
		expect(field().textContent).toContain('Boss Test (their manager)');
	});

	it('a leaver whose own manager left defaults to Go`s nearest current manager', () => {
		open({ manager: { display_name: 'Boss Test', status: 'left' } });
		expect(field().textContent).toContain('Their nearest current manager (default)');
	});

	it('the new manager is a typeahead over the directory: active members, never the leaver (RW3-M4)', async () => {
		open();
		expect(document.querySelector('select[name="manager"]')).toBeNull();
		await searchCombobox(field(), 'Te');
		await vi.waitFor(() =>
			expect(comboboxOptions()).toEqual(['Boss Test', 'Ravi Test', 'Sana Test', 'Other Test'])
		);
	});

	it('moving to the default sends no manager_id and the typed reason', async () => {
		gw.transferReports.mockResolvedValue(transferred([R1.membership_id, R2.membership_id]));
		open();
		type(reason(), 'Left the company');
		submit();
		await vi.waitFor(() => expect(gw.transferReports).toHaveBeenCalledTimes(1));
		expect(gw.transferReports).toHaveBeenCalledWith(LEAVER.membership_id, {
			manager_id: undefined,
			reason: 'Left the company'
		});
		await vi.waitFor(() => expect(document.body.textContent).toContain('2 reports moved'));
	});

	it('a chosen manager is sent', async () => {
		gw.transferReports.mockResolvedValue(transferred([R1.membership_id]));
		open();
		await searchCombobox(field(), 'Oth');
		await pickComboboxOption('Other Test');
		type(reason(), 'Team reshuffle');
		submit();
		await vi.waitFor(() => expect(gw.transferReports).toHaveBeenCalled());
		expect(gw.transferReports.mock.calls[0]![1]).toEqual({
			manager_id: OTHER.membership_id,
			reason: 'Team reshuffle'
		});
	});

	it('names every report that stayed, and why', async () => {
		gw.transferReports.mockResolvedValue(
			transferred([R1.membership_id], [{ user_id: R2.membership_id, code: 'manager_not_eligible' }])
		);
		open();
		type(reason(), 'Left');
		submit();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain('1 report moved, 1 skipped')
		);
		expect(document.body.textContent).toContain('Sana Test');
		expect(document.body.textContent).toContain('not more senior');
	});

	it('a 422 is shown inline and nothing is claimed moved', async () => {
		gw.transferReports.mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status: 422 }), { error: 'manager_not_eligible' })
		);
		open();
		type(reason(), 'Left');
		submit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('64 levels'));
		expect(document.body.textContent).not.toContain('moved');
	});

	it('a reason is required before anything is sent', () => {
		open();
		submit();
		expect(gw.transferReports).not.toHaveBeenCalled();
	});
});
