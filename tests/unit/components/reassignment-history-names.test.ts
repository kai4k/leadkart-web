/**
 * A lead's assignment history names people (`GET /users/names`), a member who left reads "(left)", and an id Go
 * does not resolve is "Unknown member": never a raw id.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import ReassignmentHistory from '#lib/features/leads/components/ReassignmentHistory.svelte';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const row = (over: Record<string, unknown> = {}) => ({
	id: U(1),
	lead_id: U(2),
	from_membership_id: U(10),
	to_membership_id: U(11),
	assigned_at: '2026-11-25T09:00:00Z',
	assigned_by_membership_id: U(12),
	reason: 'Ravi left',
	...over
});

function render(items: unknown[], names?: Map<string, unknown>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ReassignmentHistory, {
		target,
		props: { items: items as never, state: 'ready', names: names as never }
	});
	flushSync();
	return target.textContent?.replace(/\s+/g, ' ') ?? '';
}

describe('ReassignmentHistory names', () => {
	it('shows who it moved from and to and who did it, by name', () => {
		const text = render(
			[row()],
			new Map([
				[U(10), { id: U(10), display_name: 'Ravi Kumar', is_active: false }],
				[U(11), { id: U(11), display_name: 'Asha Rao', is_active: true }],
				[U(12), { id: U(12), display_name: 'Bina Boss', is_active: true }]
			])
		);
		expect(text).toContain('Reassigned · Ravi Kumar (left) → Asha Rao');
		expect(text).toContain('By Bina Boss');
		expect(text).toContain('Ravi left');
	});

	it('an id Go did not resolve is "Unknown member", never the raw id', () => {
		const text = render([row()], new Map());
		expect(text).toContain('Unknown member');
		expect(text).not.toContain(U(10).slice(-8));
	});

	it('the first assignment has no "from"', () => {
		const text = render(
			[row({ from_membership_id: null })],
			new Map([[U(11), { id: U(11), display_name: 'Asha Rao', is_active: true }]])
		);
		expect(text).toContain('Reassigned · — → Asha Rao');
	});
});
