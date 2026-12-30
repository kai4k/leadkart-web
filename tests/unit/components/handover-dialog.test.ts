/**
 * ADR 0076 L6: the handover dialog moves the ticked leads, or everything of the leaver, to a new owner with a
 * reason. A 422 `assignee_not_eligible` is shown inline and nothing is claimed moved.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{ createQuery: () => ({ data: undefined, isError: false, isFetching: false }) }
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
vi.mock('#lib/features/users/index.ts', () => ({
	createMemberPicker: () => ({
		setQuery: vi.fn(),
		options: [],
		loading: false,
		failed: false,
		emptyState: 'Type at least two characters'
	})
}));
const gw = vi.hoisted(() => ({ bulkAssign: vi.fn() }));
vi.mock('#lib/features/leads/handover/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/leads/handover/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { ApiError } from '#lib/api/api-errors.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import HandoverDialog from '#lib/components/data/HandoverDialog.svelte';
import { leadHandover } from '#lib/features/leads/handover/config.ts';
import { movedBeforeError } from '#lib/api/bulk-transfer.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { bulkAssignMutation } from '#lib/features/leads/handover/queries.ts';
import { fake } from '../../support/fake/vitest.ts';
import { BulkAssignLeadsResponse } from '../../../src/lib/api/generated/openapi-zod.ts';

// the ids the test names ('x') are what the assertions read: not held to Go's UUIDs
const assignedLeads = (
	assigned: number,
	skipped: Array<{ lead_id: string; code: 'lead_not_found' | 'lead_moved' }> = []
) => fake(BulkAssignLeadsResponse, { assigned, skipped, remaining: 0 }, { lenient: true });
import en from '../../../src/lib/i18n/locales/en.json';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

function open(extra: Partial<ComponentProps<typeof HandoverDialog>> = {}) {
	const props = reactiveProps<ComponentProps<typeof HandoverDialog>>({
		open: true,
		onOpenChange: vi.fn(),
		// the component is generic; `ComponentProps` sees it as `unknown`, so the config is widened for the test
		config: leadHandover as unknown as ComponentProps<typeof HandoverDialog>['config'],
		selection: { kind: 'member', membershipId: 'm-leaver', name: 'Ravi Kumar' },
		rows: [],
		...extra
	});
	component = mount(HandoverDialog, { target, props });
	flushSync();
}

describe('HandoverDialog', () => {
	it('says what moves: everything of the leaver, or the ticked leads', () => {
		open();
		expect(document.body.textContent).toContain('every lead of Ravi Kumar');
		unmount(component!);
		open({ selection: { kind: 'ids', ids: ['a', 'b'], name: 'Ravi Kumar' } });
		expect(document.body.textContent).toContain('2 selected leads of Ravi Kumar');
		unmount(component!);
		open({ selection: { kind: 'ids', ids: ['a'], name: 'Ravi Kumar' } });
		expect(document.body.textContent).toContain('1 selected lead of Ravi Kumar');
	});

	it('words a book by what it is, and says when its leads are with several people now (LVR-M14)', () => {
		open({ selection: { kind: 'batch', batchId: 'b-1', holders: 3 } });
		const text = document.body.textContent ?? '';
		expect(text).toContain('every lead this hand-over moved to a new owner, whoever holds it now');
		expect(text).toContain('they are with 3 people now, and each moves');
		expect(text).not.toContain(' of the book');
		unmount(component!);
		open({ selection: { kind: 'batch', batchId: 'b-1', holders: 1 } });
		expect(document.body.textContent).not.toContain('people now');
	});

	it('words its title and description from the locale (ICU, the noun an argument), like TransferDialog', () => {
		const handover = (en as { common: { transfer: { handover?: Record<string, string> } } }).common
			.transfer.handover;
		expect(handover?.title).toContain('{nouns}');
		expect(handover?.description).toMatch(/\{scope, select/);
		open();
		expect(document.body.textContent).toContain('Reassign leads');
		expect(document.body.textContent).toContain(
			'Give every lead of Ravi Kumar to a new owner. Each lead keeps its history, and the move is recorded.'
		);
	});

	it('sends nothing without a new owner and a reason', () => {
		open();
		document.querySelector<HTMLFormElement>('#handover-form')!.requestSubmit();
		flushSync();
		expect(gw.bulkAssign).not.toHaveBeenCalled();
	});
});

describe('bulkAssignMutation', () => {
	// the real-mutations helper needs no component scope
	const run = (vars: Parameters<ReturnType<typeof bulkAssignMutation>['mutateAsync']>[0]) =>
		bulkAssignMutation().mutateAsync(vars);

	it('named leads go in batches of 500 and the answers add up', async () => {
		gw.bulkAssign
			.mockResolvedValueOnce(assignedLeads(500))
			.mockResolvedValueOnce(assignedLeads(99, [{ lead_id: 'x', code: 'lead_not_found' }]));
		const ids = Array.from({ length: 600 }, (_, i) => `l${i}`);
		const out = await run({ to: 't', reason: 'Left', ids });
		expect(gw.bulkAssign).toHaveBeenCalledTimes(2);
		expect((gw.bulkAssign.mock.calls[0]![0] as { lead_ids: string[] }).lead_ids).toHaveLength(500);
		expect((gw.bulkAssign.mock.calls[1]![0] as { lead_ids: string[] }).lead_ids).toHaveLength(100);
		expect(out).toMatchObject({ assigned: 599, remaining: 0 });
		expect(out.skipped).toHaveLength(1);
	});

	it('everything of the leaver is the from-member call', async () => {
		gw.bulkAssign.mockResolvedValue(assignedLeads(3));
		await run({ to: 't', reason: 'Left', from: 'm-leaver' });
		expect(gw.bulkAssign).toHaveBeenCalledWith({
			from_assignee_membership_id: 'm-leaver',
			to_assignee_membership_id: 't',
			reason: 'Left'
		});
	});

	it('a 422 assignee_not_eligible rejects with the typed error and the cache is not touched', async () => {
		gw.bulkAssign.mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status: 422 }), { error: 'assignee_not_eligible' })
		);
		await expect(run({ to: 't', reason: 'Left', ids: ['a'] })).rejects.toMatchObject({
			code: 'assignee_not_eligible',
			status: 422
		});
		expect(h.qc.invalidateQueries).not.toHaveBeenCalled();
	});

	it('batch 1 moved, batch 2 refused: leads and tasks are re-read and the error carries the partial count', async () => {
		gw.bulkAssign.mockResolvedValueOnce(assignedLeads(500)).mockRejectedValueOnce(
			ApiError.fromResponse(new Response(null, { status: 422 }), {
				error: 'assignee_not_eligible'
			})
		);
		const ids = Array.from({ length: 600 }, (_, i) => `l${i}`);
		const caught = await run({ to: 't', reason: 'Left', ids }).catch((e: unknown) => e);
		expect(movedBeforeError(caught)).toBe(500);
		expect(h.qc.invalidateQueries).toHaveBeenCalledWith({ queryKey: queryRoots.crmLeads });
		expect(h.qc.invalidateQueries).toHaveBeenCalledWith({ queryKey: queryRoots.tasks });
	});
});
