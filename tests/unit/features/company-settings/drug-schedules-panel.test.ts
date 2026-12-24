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
	toggle: vi.fn()
}));

vi.mock('#lib/features/auth/index.ts', async () => {
	const { P } = await import('#lib/features/auth/permissions.ts');
	return { P, session: { can: (p: string) => h.held.includes(p) } };
});
vi.mock('#lib/features/company-settings/queries.ts', () => ({
	allScheduleClassesQuery: () => ({ isPending: false, isError: false, error: null, data: h.list }),
	addScheduleClassMutation: () => ({ mutateAsync: vi.fn(), reset: vi.fn() }),
	renameScheduleClassMutation: () => ({ mutateAsync: vi.fn(), reset: vi.fn() }),
	setScheduleClassActiveMutation: () => ({ mutateAsync: h.toggle, reset: vi.fn() })
}));

import DrugSchedulesPanel from '#lib/features/company-settings/components/DrugSchedulesPanel.svelte';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	h.toggle.mockReset();
});

function open(held: string[]) {
	h.held = held;
	h.list = fake(CompanyScheduleClassesDto, {
		items: [
			fake(CompanyScheduleClassDto, { label: 'Schedule H', active: true }),
			fake(CompanyScheduleClassDto, { label: 'Schedule X', active: false })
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

	it('a tax manager may add, rename and switch each one; there is no delete', () => {
		open(['company_settings.tax.manage']);
		expect(buttons()).toEqual(['Add schedule', 'Rename', 'Deactivate', 'Rename', 'Reactivate']);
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
});
