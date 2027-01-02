/** Workday rules and the holiday calendar against a stubbed API: the request each administrator action sends. */
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

const h = vi.hoisted(() => ({
	reads: {} as Record<string, unknown>,
	write: undefined as unknown as Mock<(...args: unknown[]) => Promise<unknown>>
}));

vi.mock('#lib/api/bff-client.ts', async (importOriginal) => {
	h.write = vi.fn(() => Promise.resolve<unknown>(null));
	return {
		...(await importOriginal<Record<string, unknown>>()),
		api: {
			get: vi.fn((path: string) => Promise.resolve(h.reads[path])),
			post: h.write,
			patch: h.write,
			patchResource: h.write
		}
	};
});
vi.mock('#lib/features/auth/index.ts', async () => ({
	P: (await import('#lib/features/auth/permissions.ts')).P,
	session: { can: () => true, canAny: () => true }
}));

import { ConflictError } from '#lib/api/api-errors.ts';
import { ListHolidaysResponse, WorkdayPolicyDto } from '#lib/api/generated/contract/people.ts';
import HolidaysPanel from '#lib/features/workday/components/HolidaysPanel.svelte';
import WorkdayRulesPanel from '#lib/features/workday/components/WorkdayRulesPanel.svelte';
import { currentYear } from '#lib/utils/format.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { press, show, submit, type } from '../../helpers/mount-with-query.ts';
import { openDialog, shown, until } from '../../helpers/wait.ts';

const HOLIDAY = '00000000-0000-4000-8000-000000000040';

beforeEach(() => {
	h.reads = {};
	h.write?.mockClear();
});

describe('workday rules', () => {
	it('saves the rules against the version read', async () => {
		h.reads['/v1/people/workday-rules'] = fake(WorkdayPolicyDto, {
			work_start_minute: 570,
			late_grace_minutes: 15,
			half_day_min_minutes: 240,
			full_day_min_minutes: 480,
			weekly_off_weekdays: [0],
			saturday_off_weeks: [2, 4],
			leave_year_start_month: 4,
			version: 3
		});
		show(WorkdayRulesPanel);
		await shown('dl', 'April');
		await press('Edit rules');
		await openDialog('Edit workday rules');
		await type('late_grace_minutes', '10');
		await submit('workday-rules-form');
		await until(() =>
			expect(h.write).toHaveBeenCalledWith(
				'/v1/people/workday-rules',
				expect.objectContaining({ late_grace_minutes: 10, leave_year_start_month: 4 }),
				expect.anything()
			)
		);
	});

	it('keeps the version it was opened with after a conflict re-reads the rules', async () => {
		const policy = (version: number) =>
			fake(WorkdayPolicyDto, {
				work_start_minute: 570,
				late_grace_minutes: 15,
				half_day_min_minutes: 240,
				full_day_min_minutes: 480,
				weekly_off_weekdays: [0],
				saturday_off_weeks: [2, 4],
				leave_year_start_month: 4,
				version
			});
		h.reads['/v1/people/workday-rules'] = policy(3);
		h.write?.mockImplementationOnce(() => {
			h.reads['/v1/people/workday-rules'] = { ...policy(4), late_grace_minutes: 30 };
			return Promise.reject(new ConflictError('x'));
		});
		show(WorkdayRulesPanel);
		await shown('dl', 'April');
		await press('Edit rules');
		await openDialog('Edit workday rules');
		await type('late_grace_minutes', '10');
		await submit('workday-rules-form');
		// the re-read lands behind the open dialog
		await shown('dl', '30 minutes');
		await shown('[role="alert"]', 'Close and open it again');
		await submit('workday-rules-form');
		await until(() => expect(h.write).toHaveBeenCalledTimes(2));
		expect(h.write?.mock.calls[1]?.[1]).toMatchObject({ expected_version: 3 });
	});
});

describe('holidays', () => {
	const listed = (active: boolean) =>
		fake(ListHolidaysResponse, {
			items: [
				{ id: HOLIDAY, name: 'Diwali', on_date: `${currentYear()}-11-08`, kind: 'public', active }
			]
		});

	it('says the list was cut when Go has more', async () => {
		h.reads['/v1/people/holidays'] = { ...listed(true), has_more: true };
		show(HolidaysPanel);
		await shown('[data-testid="holidays"]', 'there are more');
	});

	it('renames one', async () => {
		h.reads['/v1/people/holidays'] = listed(true);
		show(HolidaysPanel);
		(await shown<HTMLButtonElement>('[aria-label="Rename Diwali"]')).click();
		await openDialog('Rename holiday');
		await type('name', 'Deepavali');
		await submit('holiday-rename-form');
		await until(() =>
			expect(h.write).toHaveBeenCalledWith(`/v1/people/holidays/${HOLIDAY}`, { name: 'Deepavali' })
		);
	});

	it('restores a removed one, and asks for the date and name of a new one', async () => {
		h.reads['/v1/people/holidays'] = listed(false);
		show(HolidaysPanel);
		await shown('[data-testid="holidays"]', 'Diwali');
		await press('Reactivate');
		await until(() =>
			expect(h.write).toHaveBeenCalledWith(`/v1/people/holidays/${HOLIDAY}/reactivate`, {})
		);
		h.write.mockClear();
		await press('Add holiday');
		const dialog = await openDialog('Add a holiday');
		await press('Add holiday', dialog);
		await until(() => expect(dialog.querySelector('[aria-invalid="true"]')).not.toBeNull());
		expect(h.write).not.toHaveBeenCalled();
	});
});
