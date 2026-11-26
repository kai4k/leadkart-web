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

import { ApiError } from '#lib/api/errors.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import TasksHandoverDialog from '#lib/features/tasks/components/TasksHandoverDialog.svelte';
import { reassignTasksMutation } from '#lib/features/tasks/queries.ts';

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

function open(extra: Partial<ComponentProps<typeof TasksHandoverDialog>> = {}) {
	component = mount(TasksHandoverDialog, {
		target,
		props: reactiveProps<ComponentProps<typeof TasksHandoverDialog>>({
			open: true,
			onOpenChange: vi.fn(),
			fromMembershipId: 'm-leaver',
			fromName: 'Ravi Kumar',
			taskIds: [],
			rows: [],
			...extra
		})
	});
	flushSync();
}

describe('TasksHandoverDialog', () => {
	it('says what moves in task wording', () => {
		open();
		expect(document.body.textContent).toContain('every open task of Ravi Kumar');
		unmount(component!);
		open({ taskIds: ['a', 'b'] });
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
			.mockResolvedValueOnce({ batch_id: 'b1', assigned: 500, skipped: [], remaining: 0 })
			.mockResolvedValueOnce({
				batch_id: 'b2',
				assigned: 99,
				skipped: [{ work_item_id: 'x', code: 'work_item_terminal' }],
				remaining: 0
			});
		const ids = Array.from({ length: 600 }, (_, i) => `t${i}`);
		const out = await run({ to: 't', reason: 'Left', taskIds: ids });
		expect(gw.bulkReassign).toHaveBeenCalledTimes(2);
		expect(
			(gw.bulkReassign.mock.calls[1]![0] as { work_item_ids: string[] }).work_item_ids
		).toHaveLength(100);
		expect(out).toMatchObject({ assigned: 599, remaining: 0 });
	});

	it('everything of the leaver is the from-member call', async () => {
		gw.bulkReassign.mockResolvedValue({ batch_id: 'b', assigned: 3, skipped: [], remaining: 0 });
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
		await expect(run({ to: 't', reason: 'Left', taskIds: ['a'] })).rejects.toMatchObject({
			code: 'same_assignee',
			status: 422
		});
		expect(h.qc.invalidateQueries).not.toHaveBeenCalled();
	});
});
