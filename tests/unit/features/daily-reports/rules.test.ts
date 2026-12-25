import { describe, expect, it, vi } from 'vitest';
import { exportReports } from '#lib/features/daily-reports/api.ts';
import { countItems, editable } from '#lib/features/daily-reports/view-models.ts';
import { seriesRule, taskActions } from '#lib/features/tasks/view-models.ts';

describe('daily reports', () => {
	it('only a draft or a sent-back report is the writer’s to change', () => {
		const states = ['draft', 'returned', 'submitted', 'approved'];
		expect(states.filter((state) => editable({ state }))).toEqual(['draft', 'returned']);
		expect(countItems(null)).toEqual([]);
	});

	it('asks Go for the file of the box on screen', async () => {
		const f = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ id: 'e1' }), {
				status: 202,
				headers: { 'content-type': 'application/json' }
			})
		);
		vi.stubGlobal('fetch', f);
		await exportReports('to_review', 'csv').catch(() => undefined);
		expect(String(f.mock.calls[0]![0])).toBe(
			'/api/v1/people/daily-reports/export?box=to_review&format=csv'
		);
		vi.unstubAllGlobals();
	});
});

describe('a reviewed task', () => {
	const can = { manage: true, reassign: true };

	it('is submitted by its holder, never completed', () => {
		const actions = taskActions('pending', can, { required: true, mine: true, reviewer: false });
		expect(actions).toContain('submit');
		expect(actions).not.toContain('complete');
	});

	it('is decided by someone other than its holder', () => {
		const decides = (mine: boolean) =>
			taskActions('in_review', can, { required: true, mine, reviewer: true });
		expect(decides(false)).toEqual(expect.arrayContaining(['approve', 'return']));
		expect(decides(true)).not.toContain('approve');
	});

	it('says when a series repeats', () => {
		expect(seriesRule({ recurrence: { kind: 'weekly', weekdays: [4, 1] }, due_minute: 1080 })).toBe(
			'Every Monday and Thursday, due 18:00'
		);
	});
});
