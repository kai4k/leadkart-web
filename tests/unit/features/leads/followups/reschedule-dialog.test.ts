/**
 * The reschedule dialog (W3 lists 4, Task 4): what it sends, and where each refusal of Go lands: a time that has
 * passed on the time field, a follow-up that is no longer pending above the form.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const m = vi.hoisted(() => ({
	mutateAsync: undefined as unknown as ReturnType<typeof vi.fn>
}));
vi.mock('#lib/features/leads/queries.ts', () => ({
	rescheduleReminderMutation: () => ({
		mutateAsync: m.mutateAsync,
		reset: vi.fn(),
		isPending: false
	})
}));
vi.mock('#lib/features/leads/queries', () => ({
	rescheduleReminderMutation: () => ({
		mutateAsync: m.mutateAsync,
		reset: vi.fn(),
		isPending: false
	})
}));
vi.mock('#lib/components/form/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	DatePicker: (await import('../../../stubs/DatePickerStub.svelte')).default
}));

import { ApiError, ValidationError } from '#lib/api/api-errors.ts';
import RescheduleDialog from '#lib/features/leads/followups/components/RescheduleDialog.svelte';
import { followUpRow } from '#lib/features/leads/followups/view-models.ts';
import { fakeReminder } from '../../../../support/fake/vitest.ts';

let reminder: ReturnType<typeof followUpRow>;

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	reminder = followUpRow(
		fakeReminder({ state: 'pending', lead_name: 'Sharma Medicos', notes: 'Ask about the price' }),
		() => 'Neha'
	);
	m.mutateAsync = vi.fn().mockResolvedValue(null);
	target = document.body.appendChild(document.createElement('div'));
	component = mount(RescheduleDialog, {
		target,
		props: { reminder, open: true, onOpenChange: vi.fn() }
	});
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const submit = () => {
	document.querySelector<HTMLFormElement>('#reschedule-form')!.requestSubmit();
	flushSync();
};

describe('RescheduleDialog', () => {
	it('sends the new time for this reminder and its lead, and the note only when it changed', async () => {
		submit();
		await vi.waitFor(() => expect(m.mutateAsync).toHaveBeenCalledTimes(1));
		const sent = m.mutateAsync.mock.calls[0][0];
		expect(sent).toMatchObject({ id: reminder.id, leadId: reminder.leadId });
		expect(sent.req.due_at).toMatch(/T04:30:00(\.000)?Z$/); // tomorrow 10:00 in India
		expect(sent.req).not.toHaveProperty('notes');
	});

	it('maps due_in_past to the time field', async () => {
		m.mutateAsync.mockRejectedValue(new ValidationError({ due_time: 'due_in_past' }, 422));
		submit();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain('Pick a time that has not passed yet.')
		);
		expect(document.querySelector('select[name="due_time"]')?.getAttribute('aria-invalid')).toBe(
			'true'
		);
	});

	it('maps reminder_not_pending to a sentence above the form', async () => {
		m.mutateAsync.mockRejectedValue(new ApiError(409, undefined, 'reminder_not_pending'));
		submit();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain('already done or cancelled')
		);
	});
});
