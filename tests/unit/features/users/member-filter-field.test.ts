/** A multiple member filter Go caps takes no pick past the cap, and says why. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('#lib/features/users/member-picker.svelte.ts', () => ({
	createMemberPicker: () => ({ options: [], loading: false, emptyState: '', setQuery: () => {} })
}));
vi.mock('#lib/features/users/queries', () => ({ memberNamesQuery: () => ({ data: undefined }) }));

import MemberFilterField from '#lib/features/users/components/MemberFilterField.svelte';
import { show } from '../../helpers/mount-with-query.ts';
import { shown } from '../../helpers/wait.ts';

describe('MemberFilterField', () => {
	it('is full at the cap and says how to make room', async () => {
		show(MemberFilterField, {
			label: 'Requester',
			multiple: true,
			max: 2,
			value: ['a', 'b'],
			onValueChange: () => {}
		});
		await shown('body', 'At most 2');
		expect(document.querySelector('button[disabled]')).not.toBeNull();
	});
});
