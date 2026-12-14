/** The inbox row's meta names its last editor: a member, LeadKart support, or nobody (RL, ADR 0087). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { fakeInboxRow } from '../../support/fake/vitest.ts';

const held = vi.hoisted(() => ({ row: undefined as unknown }));
vi.mock('#lib/features/imports/inbox/queries.ts', () => ({
	inboxRowQuery: () => ({
		isPending: false,
		isError: false,
		error: null,
		get data() {
			return held.row;
		}
	})
}));
vi.mock('#lib/features/imports/inbox/inbox.svelte.ts', () => ({
	ROW_REFUSED: { forbidden: '', notFound: '', conflict: '' },
	createInboxRowActions: () => ({
		failure: null,
		twinId: null,
		result: null,
		retrying: false,
		retry: () => {},
		dismiss: () => {},
		saveAndRetry: () => {}
	})
}));
vi.mock('#lib/features/users/index.ts', () => ({
	memberNamesQuery: () => ({ data: new Map() }),
	attributionName: (_m: Map<string, unknown>, id: string) =>
		id === '11111111-1111-4111-8111-111111111111' ? 'Asha Rao' : id
}));

import InboxRowDetail from '#lib/features/imports/inbox/components/InboxRowDetail.svelte';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function render(over: Record<string, unknown>) {
	held.row = fakeInboxRow({ status: 'open', ...over });
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(InboxRowDetail as never, { target, props: { id: 'r-1' } });
	flushSync();
	return target.querySelector('[data-testid="import-row-edited"]');
}

describe('InboxRowDetail: last editor', () => {
	it('a member edit reads "Edited by <name>" with the time as <time datetime>', () => {
		const line = render({
			edited_at: '2026-12-13T10:00:00Z',
			edited_by_membership_id: '11111111-1111-4111-8111-111111111111',
			edited_by_support: false
		});
		expect(line!.textContent).toContain('Edited by Asha Rao');
		expect(line!.querySelector('time')!.getAttribute('datetime')).toBe('2026-12-13T10:00:00Z');
	});

	it('a LeadKart staff edit reads "LeadKart support" and never the operator person id', () => {
		const operator = '33333333-3333-4333-8333-333333333333';
		const line = render({
			edited_at: '2026-12-13T10:00:00Z',
			edited_by_support: true,
			edited_by_operator_person_id: operator
		});
		expect(line!.textContent).toContain('Edited by LeadKart support');
		expect(document.body.textContent).not.toContain(operator);
	});

	it('a row never edited has no line', () => {
		expect(render({ edited_by_support: false })).toBeNull();
	});
});
