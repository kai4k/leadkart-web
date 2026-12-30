import { describe, expect, it } from 'vitest';
import { bulkToast, keepSkipped, selectionLimitError } from '#lib/utils/bulk-change-toast.ts';

describe('shared bulk change helpers', () => {
	it('the toast counts what was skipped, by reason', () => {
		const skipped = [{ code: 'unchanged' }, { code: 'unchanged' }];
		expect(bulkToast(3, skipped, () => 'Already set')).toBe('3 changed, 2 skipped (2 already set)');
		expect(bulkToast(3, [], () => '', 'dispatched')).toBe('3 dispatched');
	});

	it('a selection past the cap is refused', () => {
		expect(selectionLimitError(200, 200)).toBeUndefined();
		expect(selectionLimitError(101, 100)).toBe('Select up to 100 at a time');
	});

	it('only the rows worth another try stay ticked', () => {
		const ticked: string[] = ['x'];
		const selection = {
			clear: () => void ticked.splice(0),
			toggle: (id: string) => void ticked.push(id)
		};
		keepSkipped(
			selection as never,
			[
				{ id: 'a', code: 'unchanged' },
				{ id: 'b', code: 'internal_error' }
			],
			(s) => s.id
		);
		expect(ticked).toEqual(['b']);
	});
});
