import { describe, expect, it, vi } from 'vitest';
import { medicineBulkActions } from '#lib/features/inventory/bulk-actions.ts';

describe('medicine bulk actions', () => {
	it('offers deactivate on a working view and reactivate on Inactive, each behind a confirm', () => {
		const run = vi.fn();
		const [off] = medicineBulkActions({ manage: true, view: 'low' }, run);
		const [on] = medicineBulkActions({ manage: true, view: 'inactive' }, run);
		expect([off!.id, on!.id]).toEqual(['deactivate', 'reactivate']);
		expect(off!.confirm).toBeDefined();
		expect(on!.confirm).toBeDefined();
		void on!.onClick!();
		expect(run).toHaveBeenCalledWith('reactivate');
	});

	it('offers nothing to someone who may not change the catalogue', () => {
		expect(medicineBulkActions({ manage: false, view: 'medicines' }, vi.fn())).toEqual([]);
	});
});
