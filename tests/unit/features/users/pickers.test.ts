/**
 * The member pickers every hand-over field binds: what is typed reaches the search, answers read as options (a
 * leaver as "(left)"), `keep` narrows what the form may offer, and an empty search says what to do next.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	result: { data: undefined, isFetching: false, isError: false } as {
		data: unknown;
		isFetching: boolean;
		isError: boolean;
	},
	typed: [] as Array<() => string>,
	purpose: [] as unknown[],
	status: [] as unknown[]
}));
vi.mock('#lib/features/users/queries.ts', () => ({
	membershipSearchQuery: (typed: () => string, purpose: unknown) => {
		h.typed.push(typed);
		h.purpose.push(purpose);
		return h.result;
	},
	directorySearchQuery: (typed: () => string, status: () => unknown) => {
		h.typed.push(typed);
		h.status.push(status());
		return h.result;
	}
}));
vi.mock('#lib/features/users/queries', () => ({
	membershipSearchQuery: (typed: () => string, purpose: unknown) => {
		h.typed.push(typed);
		h.purpose.push(purpose);
		return h.result;
	},
	directorySearchQuery: (typed: () => string, status: () => unknown) => {
		h.typed.push(typed);
		h.status.push(status());
		return h.result;
	}
}));

import { createDirectoryPicker } from '#lib/features/users/directory-picker.svelte.ts';
import { createMemberPicker } from '#lib/features/users/member-picker.svelte.ts';
import { fakeMember, fakeMemberHit } from '../../../support/fake/vitest.ts';

beforeEach(() => {
	h.result = { data: undefined, isFetching: false, isError: false };
	h.typed = [];
	h.purpose = [];
	h.status = [];
});

describe('createMemberPicker', () => {
	it("searches a lead's owners by default and a task's when asked", () => {
		createMemberPicker();
		createMemberPicker('task');
		expect(h.purpose).toEqual(['lead', 'task']);
	});

	it('hands what is typed to the search and reads the answer as options', () => {
		const asha = fakeMemberHit({
			display_name: 'Asha Rao',
			designation: 'Manager',
			status: 'active'
		});
		h.result = { data: { members: [asha] }, isFetching: true, isError: false };
		const picker = createMemberPicker();
		picker.setQuery('as');
		expect(h.typed[0]!()).toBe('as');
		expect(picker.options).toEqual([
			{ value: asha.membership_id, label: 'Asha Rao', description: 'Manager' }
		]);
		expect(picker.loading).toBe(true);
		expect(picker.failed).toBe(false);
	});

	it('a picker option of an inactive member says so', () => {
		const on = fakeMemberHit({
			display_name: 'Asha Rao',
			designation: 'Manager',
			status: 'active'
		});
		const off = fakeMemberHit({ display_name: 'Ravi K', designation: 'Rep', status: 'inactive' });
		h.result = { data: { members: [on, off] }, isFetching: false, isError: false };
		const picker = createMemberPicker();
		expect(picker.options.map((o) => o.label)).toEqual(['Asha Rao', 'Ravi K · Inactive']);
	});

	it('a hand-over picker offers active members only', () => {
		const on = fakeMemberHit({ display_name: 'Asha Rao', status: 'active' });
		const off = fakeMemberHit({ display_name: 'Ravi K', status: 'inactive' });
		h.result = { data: { members: [on, off] }, isFetching: false, isError: false };
		const picker = createMemberPicker('lead', { activeOnly: true });
		expect(picker.options.map((o) => o.label)).toEqual(['Asha Rao']);
	});

	it('offers nothing before an answer, reports a failed search, and says what to do next', () => {
		const picker = createMemberPicker();
		expect(picker.options).toEqual([]);
		expect(picker.emptyState).not.toBe('No team member matches');
		picker.setQuery('asha');
		expect(picker.emptyState).toBe('No team member matches');
		// the query's answer changes under the picker, which reads it live
		h.result.isError = true;
		expect(picker.failed).toBe(true);
	});
});

describe('createDirectoryPicker', () => {
	it('reaches the active members unless told otherwise, leavers when asked', () => {
		createDirectoryPicker();
		createDirectoryPicker(() => ({ status: 'all' }));
		expect(h.status).toEqual(['active', 'all']);
	});

	it('shows a member who left as "(left)" and keeps only what the form may offer', () => {
		const stayer = fakeMember({ status: 'active', first_name: 'Asha', last_name: 'Rao' });
		const leaver = fakeMember({ status: 'left', first_name: 'Ravi', last_name: 'Kumar' });
		h.result = {
			data: { items: [stayer, leaver], has_more: false },
			isFetching: false,
			isError: false
		};

		const everyone = createDirectoryPicker();
		expect(everyone.options.map((o) => o.value)).toEqual([
			stayer.membership_id,
			leaver.membership_id
		]);
		expect(everyone.options[1]!.label.endsWith('(left)')).toBe(true);
		expect(everyone.options[0]!.label.endsWith('(left)')).toBe(false);

		const onlyStayers = createDirectoryPicker(() => ({ keep: (m) => m.status === 'active' }));
		expect(onlyStayers.options.map((o) => o.value)).toEqual([stayer.membership_id]);
		expect(onlyStayers.hits).toEqual([stayer]);
	});

	it('says when more members match than the search returned, even when none it returned may be offered', () => {
		const leaver = fakeMember({ status: 'left' });
		h.result = { data: { items: [leaver], has_more: true }, isFetching: false, isError: false };
		const picker = createDirectoryPicker(() => ({ keep: (m) => m.status === 'active' }));
		expect(picker.options).toEqual([
			{ value: '', label: 'More people match: type more of the name', disabled: true }
		]);
	});
});
