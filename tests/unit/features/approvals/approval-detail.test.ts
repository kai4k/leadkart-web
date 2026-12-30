/**
 * One discount or write-off request in the detail pane: the decisions offered are Go's answer only (`can_decide`,
 * `can_withdraw`), Approve and Withdraw send the request's id, Reject asks for a reason first, a decided request says
 * how it was decided, and the related records are linked only for a caller who may read them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	held: new Set<string>(),
	data: undefined as unknown,
	approve: [] as unknown[],
	withdraw: [] as unknown[],
	approveError: null as Error | null,
	withdrawError: null as Error | null
}));

vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string | undefined> = {}) =>
		route
			.replace('/(app)', '')
			.replace(/\[\[?\w+(?:=\w+)?\]?\]/g, (token) => {
				const name = token.replace(/[[\]]/g, '').split('=')[0];
				return params[name] ?? '';
			})
			.replace(/\/+$/, '')
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => h.held.has(x)),
		can: (x: string) => h.held.has(x)
	}
}));
const queries = vi.hoisted(() => {
	const mutation =
		(sent: () => unknown[], failure: () => Error | null = () => null) =>
		() => ({
			isPending: false,
			get isError() {
				return failure() !== null;
			},
			get error() {
				return failure();
			},
			mutate: (v: unknown) => sent().push(v),
			mutateAsync: (v: unknown) => Promise.resolve(sent().push(v)),
			reset: () => {}
		});
	return {
		approvalQuery: () => ({
			isPending: false,
			isError: false,
			error: null,
			get data() {
				return h.data;
			},
			refetch: () => {}
		}),
		approveApprovalMutation: mutation(
			() => h.approve,
			() => h.approveError
		),
		rejectApprovalMutation: mutation(() => []),
		withdrawApprovalMutation: mutation(
			() => h.withdraw,
			() => h.withdrawError
		)
	};
});
vi.mock('#lib/features/approvals/queries.ts', () => queries);
vi.mock('#lib/features/approvals/queries', () => queries);

import ApprovalDetail from '#lib/features/approvals/components/ApprovalDetail.svelte';
import { ApiError } from '#lib/api/api-errors.ts';
import { P } from '#lib/features/auth/permissions.ts';
import { fakeApproval } from '../../../support/fake/vitest.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.held = new Set();
	h.approve = [];
	h.withdraw = [];
	h.approveError = null;
	h.withdrawError = null;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

function render(request: ReturnType<typeof fakeApproval>) {
	h.data = request;
	component = mount(ApprovalDetail as never, { target, props: { id: U(1) } });
	flushSync();
}
const button = (name: string) =>
	[...target.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);

describe('the approval detail', () => {
	it('offers Approve and Reject to a decider, and Approve sends the id', () => {
		render(
			fakeApproval({
				id: U(1),
				kind: 'discount',
				state: 'pending',
				ref: 'QT-0935',
				value: 800,
				limit: 500,
				can_decide: true,
				can_withdraw: false
			})
		);
		expect(target.querySelector('[data-testid="approval-title"]')?.textContent).toContain(
			'Discount · QT-0935'
		);
		expect(target.textContent).toContain('8%');
		expect(button('Withdraw')).toBeUndefined();
		button('Approve')!.click();
		flushSync();
		expect(h.approve).toEqual([]);
		[...document.querySelectorAll<HTMLElement>('[role="alertdialog"] button')]
			.find((b) => b.textContent?.trim() === 'Approve')!
			.click();
		expect(h.approve).toEqual([{ id: U(1), commandId: expect.any(String) }]);
		button('Reject')!.click();
		flushSync();
		expect(document.body.textContent).toContain('Reject this request');
	});

	it('offers Withdraw to the requester only, and it sends the id', () => {
		render(
			fakeApproval({
				id: U(1),
				kind: 'write_off',
				state: 'pending',
				can_decide: false,
				can_withdraw: true
			})
		);
		expect(button('Approve')).toBeUndefined();
		button('Withdraw')!.click();
		expect(h.withdraw).toEqual([{ id: U(1) }]);
	});

	it('says how a decided request was decided, with no actions', () => {
		render(
			fakeApproval({
				id: U(1),
				kind: 'discount',
				state: 'rejected',
				decided_by_name: 'Neha',
				decision_reason: 'Too thin',
				can_decide: false,
				can_withdraw: false
			})
		);
		expect(target.textContent).toContain('Rejected by Neha: Too thin');
		expect(button('Approve')).toBeUndefined();
		expect(button('Withdraw')).toBeUndefined();
	});

	// APR-I7: a failed Approve or Withdraw says why in the pane (its mutation skips the toast).
	const goError = (status: number, code: string) =>
		ApiError.fromResponse(new Response(null, { status }), { error: code });
	const pending = (over: Partial<ReturnType<typeof fakeApproval>> = {}) =>
		fakeApproval({ id: U(1), kind: 'write_off', state: 'pending', can_decide: true, ...over });

	it.each([
		[422, 'exceeds_outstanding', 'more than this bill owes'],
		[403, 'over_your_limit', 'above your own limit'],
		[409, 'invalid_state_transition', 'has just been decided'],
		[409, 'write_off_outlived', 'nothing is written off']
	])('a failed Approve (%i %s) says why', (status, code, words) => {
		h.approveError = goError(status, code);
		render(pending());
		const alert = target.querySelector('[data-testid="approval-decision-error"]');
		expect(alert?.textContent).toContain(words);
		expect(alert?.getAttribute('role')).toBe('alert');
	});

	it('a failed Withdraw says why too; no failure, no line', () => {
		render(pending({ can_decide: false, can_withdraw: true }));
		expect(target.querySelector('[data-testid="approval-decision-error"]')).toBeNull();
		unmount(component!);
		component = undefined;
		h.withdrawError = goError(403, 'not_requester');
		render(pending({ can_decide: false, can_withdraw: true }));
		expect(target.querySelector('[data-testid="approval-decision-error"]')?.textContent).toContain(
			'Only the person who asked'
		);
	});

	it('links the quotation and the customer only for a caller who may read them', () => {
		const request = fakeApproval({
			id: U(1),
			kind: 'discount',
			state: 'pending',
			ref: 'QT-0935',
			quotation_id: U(5),
			customer_lead_id: U(6)
		});
		render(request);
		expect(target.querySelector(`a[href="/orders/quotations/${U(5)}"]`)).toBeNull();
		unmount(component!);
		component = undefined;
		h.held = new Set([P.ordersQuotationsRead, P.crmLeadsRead]);
		render(request);
		expect(target.querySelector(`a[href="/orders/quotations/${U(5)}"]`)).not.toBeNull();
		// APR-M10: a team-scoped reader may not reach the lead: no link to a not-found page
		expect(target.querySelector(`a[href="/leads/${U(6)}"]`)).toBeNull();
		unmount(component!);
		component = undefined;
		h.held = new Set([P.ordersQuotationsRead, P.crmLeadsRead, P.crmLeadsReadAll]);
		render(request);
		expect(target.querySelector(`a[href="/leads/${U(6)}"]`)).not.toBeNull();
	});
});
