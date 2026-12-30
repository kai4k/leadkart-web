import { describe, expect, it } from 'vitest';
import { AUDIT_MODULES } from '#lib/features/audit/types.ts';
import { activityParams } from '#lib/features/audit/view-models.ts';
import en from '#lib/i18n/locales/en.json';

const RECORD = '01932d4e-7b1a-7c3f-9a2e-1f2d3c4b5a69';

describe('activity feed filters', () => {
	it('sends the chosen modules and records, and neither when none is chosen', () => {
		const range = { start: '', end: '' };
		expect(activityParams('', range, ['documents'], [RECORD])).toMatchObject({
			module: ['documents'],
			record_id: [RECORD]
		});
		const none = activityParams('', range, [], []);
		expect(none.module).toBeUndefined();
		expect(none.record_id).toBeUndefined();
	});

	it('has a label for every activity module', () => {
		const labels: Record<string, string> = en.audit.modules;
		expect(AUDIT_MODULES.filter((m) => !labels[m])).toEqual([]);
		expect(labels.documents).toBe('Documents');
	});
});
