/**
 * Bulk changes on leads (W3-4 Task 6): the three gateways send one fresh command id, the selection limits are
 * refused before anything is sent, and a result is read by its codes into plain English.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, describeError } from '#lib/api/errors.ts';
import { BulkChangeResponse } from '#lib/api/generated/index.ts';
import { bulkReminders, bulkStage, bulkTemperature } from '#lib/features/leads/api.ts';
import { leadBulkActions } from '#lib/features/leads/bulk-actions.ts';
import {
	BULK_CHANGE_LIMIT,
	BULK_REASSIGN_LIMIT,
	bulkChangeSummary,
	bulkChangeToast,
	bulkLimitError,
	skipReason
} from '#lib/features/leads/view-models.ts';
import { fake } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const COMMAND = U(77);
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const stub = (answer: unknown, status = 200) => {
	const fetchMock = vi.fn().mockResolvedValue(json(answer, status));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
};
const sent = (fetchMock: ReturnType<typeof vi.fn>) => {
	const init = fetchMock.mock.calls[0]![1] as RequestInit;
	return {
		url: String(fetchMock.mock.calls[0]![0]),
		method: init.method,
		commandId: new Headers(init.headers).get('X-Command-Id'),
		body: JSON.parse(String(init.body)) as Record<string, unknown>
	};
};

describe('the gateways', () => {
	it('stage: POST /crm/leads/stage-changes with the ids, the stage and the command id', async () => {
		const m = stub(fake(BulkChangeResponse, { changed: 2, skipped: [] }));
		const out = await bulkStage(
			{ lead_ids: [U(1), U(2)], stage: 'lost', lost_reason: 'Price' },
			COMMAND
		);
		expect(sent(m)).toEqual({
			url: '/api/v1/crm/leads/stage-changes',
			method: 'POST',
			commandId: COMMAND,
			body: { lead_ids: [U(1), U(2)], stage: 'lost', lost_reason: 'Price' }
		});
		expect(out.changed).toBe(2);
	});

	it('temperature: POST /crm/leads/temperature-changes', async () => {
		const m = stub(fake(BulkChangeResponse, { changed: 1, skipped: [] }));
		await bulkTemperature({ lead_ids: [U(1)], temperature: 'hot' }, COMMAND);
		expect(sent(m).url).toBe('/api/v1/crm/leads/temperature-changes');
		expect(sent(m).body).toEqual({ lead_ids: [U(1)], temperature: 'hot' });
	});

	it('reminders: POST /crm/leads/reminder-additions with the command id Go requires', async () => {
		const m = stub(fake(BulkChangeResponse, { changed: 1, skipped: [] }));
		await bulkReminders({ lead_ids: [U(1)], due_at: '2026-12-20T10:00:00+05:30' }, COMMAND);
		expect(sent(m).url).toBe('/api/v1/crm/leads/reminder-additions');
		expect(sent(m).commandId).toBe(COMMAND);
	});
});

describe('the limits', () => {
	it('stage, temperature and follow-up refuse more than 200 before sending', () => {
		expect(BULK_CHANGE_LIMIT).toBe(200);
		expect(bulkLimitError(201, BULK_CHANGE_LIMIT)).toBe('Select at most 200 leads');
		expect(bulkLimitError(200, BULK_CHANGE_LIMIT)).toBeUndefined();
	});

	it('reassign allows up to 500', () => {
		expect(BULK_REASSIGN_LIMIT).toBe(500);
		expect(bulkLimitError(500, BULK_REASSIGN_LIMIT)).toBeUndefined();
		expect(bulkLimitError(501, BULK_REASSIGN_LIMIT)).toBe('Select at most 500 leads');
	});
});

describe('the result', () => {
	it('names changed and skipped', () => {
		const skipped = Array.from({ length: 4 }, (_, i) => ({
			lead_id: U(i + 1),
			code: 'unchanged' as const
		}));
		expect(bulkChangeSummary(fake(BulkChangeResponse, { changed: 26, skipped }))).toBe(
			'26 changed, 4 skipped'
		);
		expect(bulkChangeSummary(fake(BulkChangeResponse, { changed: 3, skipped: [] }))).toBe(
			'3 changed'
		);
		expect(
			bulkChangeSummary(fake(BulkChangeResponse, { changed: 0, skipped: skipped.slice(0, 1) }))
		).toBe('0 changed, 1 skipped');
	});

	it('the toast adds why, by reason', () => {
		const skipped = [
			{ lead_id: U(1), code: 'unchanged' as const },
			{ lead_id: U(2), code: 'unchanged' as const },
			{ lead_id: U(3), code: 'lead_terminal' as const }
		];
		expect(bulkChangeToast(fake(BulkChangeResponse, { changed: 5, skipped }))).toBe(
			'5 changed, 3 skipped (2 already set, 1 already won or lost)'
		);
		expect(bulkChangeToast(fake(BulkChangeResponse, { changed: 5, skipped: [] }))).toBe(
			'5 changed'
		);
	});

	it('reads every skipped row by its code', () => {
		expect(skipReason('unchanged')).toBe('Already set');
		expect(skipReason('lead_not_found')).toBe('Not found, or not yours to change');
		expect(skipReason('lead_terminal')).toBe('Already won or lost');
		expect(skipReason('stage_not_allowed')).toBe('Cannot go back or skip a stage');
	});

	it('words the refusals that stop the whole call, whatever the status', () => {
		const words: Record<string, string> = {
			too_many_leads: 'Select at most 200 leads at a time.',
			invalid_selection: 'Select at least one lead.',
			command_id_required: 'This step could not be confirmed. Check what is left, then continue.',
			search_too_broad: 'That matches too many records. Type more to narrow it.'
		};
		for (const [code, copy] of Object.entries(words))
			for (const status of [400, 422])
				expect(describeError(new ApiError(status, undefined, code))).toBe(copy);
	});
});

describe('the bulk actions', () => {
	const open = vi.fn();
	it('are the four a person with crm.leads.manage and assign may run', () => {
		const actions = leadBulkActions({ manage: true, assign: true }, open);
		expect(actions.map((a) => a.id)).toEqual(['reassign', 'stage', 'temperature', 'follow-up']);
	});
	it('drop reassign without assign, and all without manage', () => {
		expect(leadBulkActions({ manage: true, assign: false }, open).map((a) => a.id)).toEqual([
			'stage',
			'temperature',
			'follow-up'
		]);
		expect(leadBulkActions({ manage: false, assign: true }, open).map((a) => a.id)).toEqual([
			'reassign'
		]);
	});
	it('each opens its own dialog', async () => {
		const actions = leadBulkActions({ manage: true, assign: true }, open);
		await actions[1]!.onClick?.();
		expect(open).toHaveBeenCalledWith('stage');
	});
});

describe('after a change', () => {
	it('keeps the skipped selected', async () => {
		const { createBulkSelection } = await import('#lib/hooks/use-bulk-selection.svelte.ts');
		const { keepSkipped } = await import('#lib/features/leads/bulk-actions.ts');
		const selection = createBulkSelection<{ id: string }>();
		[U(1), U(2), U(3)].forEach((id) => selection.toggle(id));
		keepSkipped(selection, [{ lead_id: U(2), code: 'lead_terminal' }]);
		expect([...selection.selected]).toEqual([U(2)]);
	});

	it('does not tick again the leads that were already at the target: they are done', async () => {
		const { createBulkSelection } = await import('#lib/hooks/use-bulk-selection.svelte.ts');
		const { keepSkipped } = await import('#lib/features/leads/bulk-actions.ts');
		const selection = createBulkSelection<{ id: string }>();
		[U(1), U(2), U(3), U(4)].forEach((id) => selection.toggle(id));
		keepSkipped(selection, [
			{ lead_id: U(1), code: 'unchanged' },
			{ lead_id: U(2), code: 'stage_not_allowed' },
			{ lead_id: U(3), code: 'lead_not_found' }
		]);
		expect([...selection.selected].sort()).toEqual([U(2), U(3)]);
	});
});

describe('the command key', () => {
	it('is the same for the same leads in any order and the same fields, another for another body', async () => {
		const { bulkRequestKey } = await import('#lib/features/leads/view-models.ts');
		const a = { lead_ids: [U(2), U(1)], stage: 'interested' as const };
		expect(bulkRequestKey(a)).toBe(bulkRequestKey({ stage: 'interested', lead_ids: [U(1), U(2)] }));
		expect(bulkRequestKey(a)).not.toBe(bulkRequestKey({ ...a, stage: 'won' as const }));
		expect(bulkRequestKey(a)).not.toBe(bulkRequestKey({ ...a, lead_ids: [U(1)] }));
	});

	it('Go refusing a reused key is worded, by code', () => {
		expect(describeError(new ApiError(422, undefined, 'idempotency.key_reuse'))).toMatch(
			/already sent|different/i
		);
	});
});
