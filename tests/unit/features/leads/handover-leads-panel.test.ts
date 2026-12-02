/**
 * HandoverLeadsPanel: a leaver's leads in the shared handover panel, with what waits (by stage, reminders) from the
 * summary, and the reassign buttons only for a caller who may assign leads.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	items: [] as unknown[],
	summary: undefined as unknown,
	mayAssign: true,
	assignee: [] as string[]
}));
vi.mock('#lib/features/leads/handover/queries', () => ({
	handoverLeadsInfiniteQuery: (get: () => string) => {
		h.assignee.push(get());
		return {
			query: { error: null, refetch: vi.fn(), fetchNextPage: vi.fn() },
			meta: undefined,
			sentinelRef: null,
			rootRef: null,
			get items() {
				return h.items;
			},
			state: h.items.length ? 'ready' : 'empty',
			error: null,
			isFetching: false,
			isFetchingNextPage: false,
			hasNextPage: false,
			truncated: false
		};
	},
	handoverSummaryQuery: () => ({
		get data() {
			return h.summary;
		}
	})
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { canAny: () => h.mayAssign }
}));
vi.mock('#lib/features/leads/handover/config', () => ({ leadHandover: {} }));
vi.mock('#lib/components/data/HandoverDialog.svelte', async () => ({
	default: (await import('../../components/stubs/Nothing.svelte')).default
}));

import HandoverLeadsPanel from '#lib/features/leads/handover/components/HandoverLeadsPanel.svelte';
import { exact, fake, fakeLead } from '../../../support/fake/vitest.ts';
import { HandoverSummaryResponse } from '../../../../src/lib/api/generated/openapi-zod.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.mayAssign = true;
	h.summary = undefined;
	h.assignee = [];
	h.items = [
		fakeLead({ contact_name: 'Dr. Iyer', stage: 'new' }),
		fakeLead({ contact_name: 'Nila Clinic', stage: 'contacted' })
	];
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

function render() {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(HandoverLeadsPanel, {
		target,
		props: { membershipId: '0190a000-0000-7000-8000-000000000001', name: 'Ravi Kumar' }
	});
	flushSync();
}
const names = () => [...target.querySelectorAll('button')].map((b) => b.textContent?.trim());

describe('HandoverLeadsPanel', () => {
	it("reads the leaver's leads and shows each with its stage in words", () => {
		render();
		expect(h.assignee[0]).toBe('0190a000-0000-7000-8000-000000000001');
		const text = target.textContent!;
		expect(text).toContain('Dr. Iyer');
		expect(text).toContain('Nila Clinic');
		expect(text).toContain('New');
		expect(text).toContain('Contacted');
	});

	it('says what waits for a new owner once the summary lands, and nothing before', () => {
		render();
		expect(target.textContent).not.toContain('pending reminder');
		unmount(component!);
		target.remove();
		h.summary = fake(
			HandoverSummaryResponse,
			{ leads_by_stage: exact({ new: 3, contacted: 2 }), pending_reminders: 4 },
			{ lenient: true }
		);
		render();
		expect(target.textContent).toContain('5 leads and 4 pending reminders');
		expect(target.textContent).toContain('New 3');
		expect(target.textContent).toContain('Contacted 2');
	});

	it('offers the two ways out, named by leads, to a caller who may assign', () => {
		render();
		expect(names()).toContain('Reassign all leads');
		expect(names()).toContain('Reassign selected leads (0)');
	});

	it('offers none to a caller who may not', () => {
		h.mayAssign = false;
		render();
		expect(names().some((n) => n?.startsWith('Reassign'))).toBe(false);
	});
});
