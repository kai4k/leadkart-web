/**
 * Setting a reminder (RW2-I6): the "Remind" typeahead searches the members Go lets the caller assign to
 * (`GET /users/search`, opened by `crm.leads.assign`). A person who may not assign is reminding themselves: the field
 * is fixed to "Me" and no search is offered.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const held = vi.hoisted(() => ({ set: new Set<string>() }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => held.set.has(x)),
		can: (x: string) => held.set.has(x),
		principal: { membershipId: 'me' }
	}
}));
vi.mock('#lib/features/leads/queries.ts', () => ({
	createReminderMutation: () => ({
		isPending: false,
		mutateAsync: () => Promise.resolve({}),
		reset: () => {}
	})
}));
vi.mock('#lib/features/users/index.ts', () => ({
	createMemberPicker: () => ({
		options: [],
		loading: false,
		failed: false,
		emptyState: '',
		setQuery: () => {}
	})
}));

import ReminderDialog from '#lib/features/leads/components/ReminderDialog.svelte';
import { P } from '#lib/features/auth/permissions.ts';

let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	held.set = new Set([P.crmLeadsRead, P.crmLeadsManage]);
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function render() {
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(ReminderDialog, {
		target,
		props: { leadId: 'x', open: true, onOpenChange: () => {} }
	});
	flushSync();
}
const dialog = () => document.querySelector('[role="dialog"]')!;

describe('who a reminder reminds', () => {
	it('is fixed to "Me" for a person who may not assign: no member search', () => {
		render();
		expect(dialog().querySelector('[role="combobox"]')).toBeNull();
		expect(dialog().textContent).toContain('Remind');
		expect(dialog().textContent).toContain('Me');
	});

	it('is a member typeahead for a person who may assign', () => {
		held.set.add(P.crmLeadsAssign);
		render();
		expect(dialog().querySelector('[role="combobox"]')).not.toBeNull();
	});
});
