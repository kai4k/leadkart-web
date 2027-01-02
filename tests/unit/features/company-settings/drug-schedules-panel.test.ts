/**
 * The drug schedules section: every class with its state. A holder of `company_settings.tax.manage` is offered
 * Add, Rename and Deactivate / Reactivate (never Delete); a reader sees the list with nothing to press.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { fake } from '../../../support/fake/vitest.ts';
import {
	CompanyScheduleClassDto,
	CompanyScheduleClassesDto
} from '../../../../src/lib/api/generated/openapi-zod.ts';

const h = vi.hoisted(() => ({
	held: [] as string[],
	list: undefined as unknown,
	toggle: vi.fn(),
	add: vi.fn(),
	rename: vi.fn()
}));

vi.mock('#lib/features/auth/index.ts', async () => {
	const { P } = await import('#lib/features/auth/permissions.ts');
	return { P, session: { can: (p: string) => h.held.includes(p) } };
});
vi.mock('#lib/features/company-settings/queries.ts', () => ({
	allScheduleClassesQuery: () => ({ isPending: false, isError: false, error: null, data: h.list }),
	addScheduleClassMutation: () => ({ mutateAsync: h.add, reset: vi.fn() }),
	renameScheduleClassMutation: () => ({ mutateAsync: h.rename, reset: vi.fn() }),
	setScheduleClassActiveMutation: () => ({ mutateAsync: h.toggle, reset: vi.fn() })
}));

import DrugSchedulesPanel from '#lib/features/company-settings/components/DrugSchedulesPanel.svelte';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	h.toggle.mockReset();
	h.add.mockReset();
	h.rename.mockReset();
});

const H_ID = '0192f000-0000-7000-8000-000000000001';

function open(held: string[]) {
	h.held = held;
	h.list = fake(CompanyScheduleClassesDto, {
		items: [
			fake(CompanyScheduleClassDto, {
				id: H_ID,
				label: 'Schedule H',
				active: true,
				prescription_schedule: 'schedule_h'
			}),
			fake(CompanyScheduleClassDto, {
				label: 'Schedule X',
				active: false,
				prescription_schedule: undefined
			})
		]
	});
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(DrugSchedulesPanel, { target });
	flushSync();
}
const buttons = () =>
	[...document.querySelectorAll<HTMLButtonElement>('button')].map((b) => b.textContent?.trim());

describe('Drug schedules in Company settings', () => {
	it('a reader sees each class and its state, with nothing to press', () => {
		open(['company_settings.read']);
		const text = document.body.textContent ?? '';
		expect(text).toContain('Schedule H');
		expect(text).toContain('Schedule X');
		expect(text).toContain('Inactive');
		expect(buttons()).toEqual([]);
	});

	it('a tax manager may add, edit and switch each one; there is no delete', () => {
		open(['company_settings.tax.manage']);
		expect(buttons()).toEqual(['Add schedule', 'Edit', 'Deactivate', 'Edit', 'Reactivate']);
	});

	it('a switch asks a reason before anything is sent', () => {
		open(['company_settings.tax.manage']);
		document
			.querySelector<HTMLButtonElement>('button[aria-label="Deactivate Schedule H"]')!
			.click();
		flushSync();
		expect(document.body.textContent).toContain('Deactivate Schedule H?');
		expect(h.toggle).not.toHaveBeenCalled();
	});

	const click = (selector: string) => {
		document.querySelector<HTMLButtonElement>(selector)!.click();
		flushSync();
	};
	const type = (name: string, value: string) => {
		const field = document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
		field.value = value;
		field.dispatchEvent(
			new Event(field.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })
		);
		flushSync();
	};
	const submit = () => {
		document.querySelector<HTMLFormElement>('#drug-schedule-form')!.requestSubmit();
		flushSync();
	};
	const picked = () =>
		document.querySelector<HTMLSelectElement>('select[name="prescription_schedule"]')!.value;

	it('a new class says which prescription schedule it stands for', async () => {
		open(['company_settings.tax.manage']);
		[...document.querySelectorAll('button')]
			.find((b) => b.textContent?.trim() === 'Add schedule')!
			.click();
		flushSync();
		expect(picked()).toBe('');
		type('label', 'Narcotic');
		type('prescription_schedule', 'schedule_x');
		type('reason', 'new class');
		submit();
		await vi.waitFor(() =>
			expect(h.add).toHaveBeenCalledWith({
				body: { label: 'Narcotic', prescription_schedule: 'schedule_x', reason: 'new class' }
			})
		);
	});

	it('editing keeps the schedule the class has, and "None" clears it', async () => {
		open(['company_settings.tax.manage']);
		click('button[aria-label="Edit Schedule H"]');
		expect(picked()).toBe('schedule_h');
		type('prescription_schedule', '');
		type('reason', 'not a scheduled drug');
		submit();
		await vi.waitFor(() =>
			expect(h.rename).toHaveBeenCalledWith({
				id: H_ID,
				body: { label: 'Schedule H', prescription_schedule: '', reason: 'not a scheduled drug' }
			})
		);
	});
});
