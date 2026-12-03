/**
 * DeactivateUserDialog's handover choices (ADR 0077): the tray of what the act settles, the team lead named, the
 * auto choice off when nobody can take the work, the reports' new manager asked only when they have reports, a
 * named receiver required, and Go's refusal of the receiver or of the reports' manager landing on its own field.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	preview: undefined as unknown,
	names: undefined as unknown,
	mayAssign: true
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (fn: () => { queryKey: readonly unknown[] }) => ({
				get data() {
					const key = fn().queryKey;
					if (key.includes('handover-preview')) return h.preview;
					if (key.includes('names')) return h.names;
					return undefined;
				}
			})
		}
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
vi.mock('#lib/features/auth/index.ts', async () => ({
	displayName: (u: { first_name: string }) => u.first_name,
	ACTION: (await import('#lib/features/auth/permissions.ts')).ACTION,
	session: { canAny: () => h.mayAssign }
}));
const picker = vi.hoisted(() => ({
	make: () => ({
		setQuery: () => {},
		options: [{ value: 'm-new', label: 'Asha Rao' }],
		hits: [],
		loading: false,
		failed: false,
		emptyState: 'Type at least two characters'
	})
}));
vi.mock('#lib/features/users/member-picker.svelte.ts', () => ({
	createMemberPicker: picker.make
}));
vi.mock('#lib/features/users/member-picker.svelte', () => ({ createMemberPicker: picker.make }));
vi.mock('#lib/features/users/directory-picker.svelte.ts', () => ({
	createDirectoryPicker: picker.make
}));
vi.mock('#lib/features/users/directory-picker.svelte', () => ({
	createDirectoryPicker: picker.make
}));
const gw = vi.hoisted(() => ({ deactivateUser: vi.fn() }));
vi.mock('#lib/features/users/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/users/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { ValidationError } from '#lib/api/errors.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import DeactivateUserDialog from '#lib/features/users/components/DeactivateUserDialog.svelte';
import type { UserDto } from '#lib/features/users/types.ts';
import { comboboxTrigger, pickComboboxOption, searchCombobox } from '../helpers/combobox.ts';
import { quiet } from '../helpers/wait.ts';
import { fakeHandoverPreview } from '../../support/fake/vitest.ts';
import en from '../../../src/lib/i18n/locales/en.json';

const LEAVER = { membership_id: 'm-leaver', first_name: 'Leaver', status: 'active' } as UserDto;
const LEAD = '0190a000-0000-7000-8000-00000000000a';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	h.mayAssign = true;
	h.preview = undefined;
	h.names = undefined;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const text = () => document.body.textContent ?? '';
function open() {
	component = mount(DeactivateUserDialog, {
		target,
		props: { open: true, user: LEAVER, onOpenChange: vi.fn() }
	});
	flushSync();
}
const radio = (label: string) =>
	[...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
		(r.closest('label')?.textContent ?? r.parentElement?.textContent ?? '').includes(label)
	)!;
function reasonAndSubmit(reason = 'Resigned') {
	const box = document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
	box.value = reason;
	box.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
	document.querySelector<HTMLFormElement>('#deactivate-user-form')!.requestSubmit();
	flushSync();
}

describe('what the act settles', () => {
	it("lists the counts, names the team lead, and asks the reports' new manager when there are reports", () => {
		h.preview = fakeHandoverPreview({
			direct_reports: 2,
			pending_requests_raised: 1,
			requests_waiting_on_them: 0,
			effective_manager: LEAD,
			work_manager: LEAD,
			auto_candidates: 3
		});
		h.names = new Map([[LEAD, { display_name: 'Asha Rao' }]]);
		open();
		const tray = document.querySelector('[data-testid="handover-counts"]')!;
		expect(tray.textContent).toContain('2 people report to them');
		expect(tray.textContent).toContain('1 permission request they raised will be cancelled');
		expect(text()).toContain('Their team lead, Asha Rao');
		expect(text()).toContain('The lightest-loaded of 3 teammates');
		expect(text()).toContain('Their reports move under');
	});

	it('shows no tray and no reports field for a member with neither', () => {
		h.preview = fakeHandoverPreview({
			direct_reports: 0,
			pending_requests_raised: 0,
			requests_waiting_on_them: 0,
			auto_candidates: 0
		});
		open();
		expect(document.querySelector('[data-testid="handover-counts"]')).toBeNull();
		expect(text()).not.toContain('Their reports move under');
		expect(text()).toContain('No teammate can take the work');
		expect(radio('Auto-assign').hasAttribute('disabled')).toBe(true);
	});
});

describe('a named receiver', () => {
	it('is required: choosing "Someone else" and naming no one sends nothing', async () => {
		open();
		radio('Someone else').click();
		flushSync();
		expect(text()).toContain('New owner of their leads and tasks');
		reasonAndSubmit();
		await quiet();
		expect(gw.deactivateUser).not.toHaveBeenCalled();
	});

	it("goes to Go as the work's member", async () => {
		gw.deactivateUser.mockResolvedValue({ ...LEAVER, status: 'inactive' });
		open();
		radio('Someone else').click();
		flushSync();
		await searchCombobox(comboboxTrigger(), 'as');
		await pickComboboxOption('Asha Rao');
		reasonAndSubmit();
		await vi.waitFor(() => expect(gw.deactivateUser).toHaveBeenCalledOnce());
		expect(gw.deactivateUser).toHaveBeenCalledWith('m-leaver', {
			reason: 'Resigned',
			handover: { work: { to: 'member', membership_id: 'm-new' } }
		});
	});

	it("Go's refusal of the receiver lands on the receiver's field", async () => {
		gw.deactivateUser.mockRejectedValue(
			new ValidationError({ 'handover.work.membership_id': 'cannot work leads' }, 422)
		);
		open();
		radio('Someone else').click();
		flushSync();
		await searchCombobox(comboboxTrigger(), 'as');
		await pickComboboxOption('Asha Rao');
		reasonAndSubmit();
		await vi.waitFor(() => expect(gw.deactivateUser).toHaveBeenCalledOnce());
		// the refusal is read from the field's own copy, not a toast or the banner
		await vi.waitFor(() => expect(text()).toContain(en.form.errors.handoverMemberLacksPermission));
	});

	it('is not offered to a caller who may not search receivers', () => {
		h.mayAssign = false;
		open();
		expect(radio('Someone else')).toBeUndefined();
	});
});
