/**
 * ADR 0076 G4e: the tasks handover is the lead handover's pattern. Named tasks go in batches of 500, everything of the
 * leaver is the from-member call, a 422 is the typed error, and the dialog says what moves (task wording).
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
const gw = vi.hoisted(() => ({ bulkReassign: vi.fn() }));
vi.mock('#lib/features/tasks/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/tasks/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { ApiError } from '#lib/api/api-errors.ts';
import { movedBeforeError } from '#lib/api/bulk-transfer.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import HandoverDialog from '#lib/components/data/HandoverDialog.svelte';
import { taskHandover } from '#lib/features/tasks/config.ts';
import { reassignTasksMutation } from '#lib/features/tasks/queries.ts';
import { fake } from '../../support/fake/vitest.ts';
import { BulkReassignWorkItemsResponse } from '../../../src/lib/api/generated/openapi-zod.ts';

// the ids the test names ('x') are what the assertions read: not held to Go's UUIDs
const reassigned = (
	assigned: number,
	skipped: Array<{ work_item_id: string; code: 'work_item_not_found' | 'work_item_terminal' }> = []
) =>
	fake(
		BulkReassignWorkItemsResponse,
		{ assigned, skipped, remaining: 0 },
		{
			lenient: true
		}
	);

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
	component = mount(HandoverDialog, {
		target,
		props: reactiveProps<ComponentProps<typeof HandoverDialog>>({
			open: true,
			onOpenChange: vi.fn(),
			// the component is generic; `ComponentProps` sees it as `unknown`, so the config is widened for the test
			config: taskHandover as unknown as ComponentProps<typeof HandoverDialog>['config'],
			selection: { kind: 'member', membershipId: 'm-leaver', name: 'Ravi Kumar' },
			rows: [],
			...extra
		})
	});
	flushSync();
}

describe('HandoverDialog (tasks config)', () => {
	it('says what moves in task wording', () => {
		open();
		expect(document.body.textContent).toContain('every task of Ravi Kumar');
		unmount(component!);
		open({ selection: { kind: 'ids', ids: ['a', 'b'], name: 'Ravi Kumar' } });
		expect(document.body.textContent).toContain('2 selected tasks of Ravi Kumar');
	});

	it('sends nothing without a new owner and a reason', () => {
		open();
		document.querySelector<HTMLFormElement>('#tasks-handover-form')!.requestSubmit();
		flushSync();
		expect(gw.bulkReassign).not.toHaveBeenCalled();
	});
});

describe('reassignTasksMutation', () => {
	const run = (vars: Parameters<ReturnType<typeof reassignTasksMutation>['mutateAsync']>[0]) =>
		reassignTasksMutation().mutateAsync(vars);

	it('named tasks go in batches of 500 and the answers add up', async () => {
		gw.bulkReassign
			.mockResolvedValueOnce(reassigned(500))
			.mockResolvedValueOnce(reassigned(99, [{ work_item_id: 'x', code: 'work_item_terminal' }]));
		const ids = Array.from({ length: 600 }, (_, i) => `t${i}`);
		const out = await run({ to: 't', reason: 'Left', ids });
		expect(gw.bulkReassign).toHaveBeenCalledTimes(2);
		expect(
			(gw.bulkReassign.mock.calls[1]![0] as { work_item_ids: string[] }).work_item_ids
		).toHaveLength(100);
		expect(out).toMatchObject({ assigned: 599, remaining: 0 });
	});

	it('everything of the leaver is the from-member call', async () => {
		gw.bulkReassign.mockResolvedValue(reassigned(3));
		await run({ to: 't', reason: 'Left', from: 'm-leaver' });
		expect(gw.bulkReassign).toHaveBeenCalledWith({
			from_assignee_membership_id: 'm-leaver',
			to_assignee_membership_id: 't',
			reason: 'Left'
		});
	});

	it('a 422 same_assignee rejects with the typed error and the cache is not touched', async () => {
		gw.bulkReassign.mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status: 422 }), { error: 'same_assignee' })
		);
		await expect(run({ to: 't', reason: 'Left', ids: ['a'] })).rejects.toMatchObject({
			code: 'same_assignee',
			status: 422
		});
		expect(h.qc.invalidateQueries).not.toHaveBeenCalled();
	});

	it('batch 1 moved, batch 2 refused: the tasks are re-read and the error carries the partial count', async () => {
		gw.bulkReassign.mockResolvedValueOnce(reassigned(500)).mockRejectedValueOnce(
			ApiError.fromResponse(new Response(null, { status: 422 }), {
				error: 'assignee_not_eligible'
			})
		);
		const ids = Array.from({ length: 600 }, (_, i) => `t${i}`);
		const caught = await run({ to: 't', reason: 'Left', ids }).catch((e: unknown) => e);
		expect(movedBeforeError(caught)).toBe(500);
		expect(h.qc.invalidateQueries).toHaveBeenCalledWith({ queryKey: queryRoots.tasks });
	});
});
