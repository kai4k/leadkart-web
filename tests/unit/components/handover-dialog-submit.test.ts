/**
 * HandoverDialog's submit (ADR 0076 L6): the chosen owner and the reason go to Go as the selection says, the answer
 * is told in words, and a run that stopped after earlier batches moved is told as a partial move, not as a failure
 * that moved nothing.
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
		options: [{ value: 'm-new', label: 'Asha Rao' }],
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
import HandoverDialog from '#lib/components/data/HandoverDialog.svelte';
import { leadHandover } from '#lib/features/leads/handover/config.ts';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { comboboxTrigger, pickComboboxOption, searchCombobox } from '../helpers/combobox.ts';
import { fake } from '../../support/fake/vitest.ts';
import { BulkAssignLeadsResponse } from '../../../src/lib/api/generated/openapi-zod.ts';

const answer = (assigned: number, remaining = 0) =>
	fake(BulkAssignLeadsResponse, { assigned, skipped: [], remaining }, { lenient: true });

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

function open(selection: ComponentProps<typeof HandoverDialog>['selection']) {
	component = mount(HandoverDialog, {
		target,
		props: reactiveProps<ComponentProps<typeof HandoverDialog>>({
			open: true,
			onOpenChange: vi.fn(),
			config: leadHandover as unknown as ComponentProps<typeof HandoverDialog>['config'],
			selection,
			rows: []
		})
	});
	flushSync();
}

async function fillAndSubmit(reason = 'Left the company') {
	await searchCombobox(comboboxTrigger(), 'as');
	await pickComboboxOption('Asha Rao');
	const box = document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
	box.value = reason;
	box.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
	document.querySelector<HTMLFormElement>('#handover-form')!.requestSubmit();
	flushSync();
}

describe('HandoverDialog submit', () => {
	it('sends the chosen owner and the reason for everything of the leaver, and tells the count', async () => {
		gw.bulkAssign.mockResolvedValue(answer(12));
		open({ kind: 'member', membershipId: 'm-leaver', name: 'Ravi Kumar' });
		await fillAndSubmit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('12 leads reassigned'));
		expect(gw.bulkAssign).toHaveBeenCalledWith({
			from_assignee_membership_id: 'm-leaver',
			to_assignee_membership_id: 'm-new',
			reason: 'Left the company'
		});
	});

	it('names the ticked leads only', async () => {
		gw.bulkAssign.mockResolvedValue(answer(2));
		open({ kind: 'ids', ids: ['a', 'b'], name: 'Ravi Kumar' });
		await fillAndSubmit();
		await vi.waitFor(() => expect(gw.bulkAssign).toHaveBeenCalledOnce());
		expect(gw.bulkAssign).toHaveBeenCalledWith({
			lead_ids: ['a', 'b'],
			to_assignee_membership_id: 'm-new',
			reason: 'Left the company'
		});
	});

	it('a run that stopped after a batch moved says how many moved and why it stopped', async () => {
		gw.bulkAssign.mockResolvedValueOnce(answer(500, 20)).mockRejectedValueOnce(
			ApiError.fromResponse(new Response(null, { status: 422 }), {
				error: 'assignee_not_eligible'
			})
		);
		open({ kind: 'member', membershipId: 'm-leaver', name: 'Ravi Kumar' });
		await fillAndSubmit();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain(
				'500 leads reassigned before the transfer stopped'
			)
		);
	});

	it('a failure before anything moved is the dialog error, never a "0 moved" summary', async () => {
		gw.bulkAssign.mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status: 422 }), {
				error: 'assignee_not_eligible'
			})
		);
		open({ kind: 'member', membershipId: 'm-leaver', name: 'Ravi Kumar' });
		await fillAndSubmit();
		await vi.waitFor(() => expect(gw.bulkAssign).toHaveBeenCalledOnce());
		flushSync();
		expect(document.body.textContent).not.toContain('before the transfer stopped');
		expect(document.body.textContent).not.toContain('leads reassigned');
	});
});
