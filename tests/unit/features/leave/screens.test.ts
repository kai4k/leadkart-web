/**
 * The leave screens against a stubbed API: what a member, an approver and an administrator see, and the request each
 * action sends.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	permissions: [] as string[],
	reads: {} as Record<string, unknown>,
	post: undefined as unknown as ReturnType<typeof vi.fn>,
	patch: undefined as unknown as ReturnType<typeof vi.fn>
}));

vi.mock('#lib/api/bff-client.ts', async (importOriginal) => {
	h.post = vi.fn(() => Promise.resolve(null));
	h.patch = vi.fn(() => Promise.resolve(null));
	return {
		...(await importOriginal<Record<string, unknown>>()),
		api: {
			get: vi.fn((path: string) =>
				path in h.reads
					? Promise.resolve(h.reads[path])
					: Promise.reject(new Error(`unexpected read ${path}`))
			),
			post: h.post,
			patch: h.patch
		}
	};
});
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/team/leave')) };
});
vi.mock('$app/navigation', async (importOriginal) => {
	const { page } = await import('$app/state');
	// the pane is a history entry: `goto(url, { state })` is what opens it
	const goto = (_url: unknown, opts?: { state?: App.PageState }) => {
		(page as { state: App.PageState }).state = opts?.state ?? {};
		return Promise.resolve();
	};
	return { ...(await importOriginal<Record<string, unknown>>()), goto };
});
vi.mock('#lib/features/auth/index.ts', async () => ({
	P: (await import('#lib/features/auth/permissions.ts')).P,
	session: {
		principal: { membershipId: '00000000-0000-4000-8000-000000000001' },
		can: (p: string) => h.permissions.includes(p),
		canAny: (...ps: string[]) => ps.some((p) => h.permissions.includes(p))
	}
}));

import {
	LeaveBalanceRegisterResponse,
	LeaveBalancesResponse,
	LeavePreviewDto,
	LeaveRequestDetailDto,
	LeaveBalanceDto,
	LeaveTypeDto,
	ListLeaveRequestsResponse,
	ListLeaveTypesResponse
} from '#lib/api/generated/contract/people.ts';
import { P } from '#lib/features/auth/permissions.ts';
import LeaveApp from '#lib/features/leave/components/LeaveApp.svelte';
import LeaveBalancesPanel from '#lib/features/leave/components/LeaveBalancesPanel.svelte';
import LeavePreview from '#lib/features/leave/components/LeavePreview.svelte';
import LeaveRequestDetail from '#lib/features/leave/components/LeaveRequestDetail.svelte';
import LeaveTypesPanel from '#lib/features/leave/components/LeaveTypesPanel.svelte';
import { fake } from '../../../support/fake/vitest.ts';
import { press, show, submit, type } from '../../helpers/mount-with-query.ts';
import { openDialog, shown, until } from '../../helpers/wait.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ME = U(1);
const casual = fake(LeaveTypeDto, {
	id: U(10),
	code: 'CL',
	name: 'Casual',
	paid: true,
	unlimited: false,
	half_day_allowed: true,
	yearly_quota_half_days: 24,
	carry_forward_max_half_days: 4,
	active: true
});
const balance = fake(
	LeaveBalanceDto,
	{
		leave_type_id: casual.id,
		granted_half_days: 24,
		carried_half_days: 2,
		carried_out_half_days: 0,
		adjusted_half_days: 0,
		taken_half_days: 4,
		pending_half_days: 2,
		available_half_days: 20
	},
	{ seed: 1 }
);
const request = (over: Record<string, unknown> = {}) =>
	fake(LeaveRequestDetailDto, {
		id: U(20),
		membership_id: U(2),
		member_name: 'Asha Rao',
		leave_type_id: casual.id,
		from_date: '2099-01-05',
		to_date: '2099-01-06',
		from_half: 'full',
		to_half: 'full',
		half_days: 4,
		reason: 'Family function',
		decision_reason: '',
		cancel_reason: '',
		state: 'pending',
		applied_at: '2098-12-01T04:00:00Z',
		balance: { ...balance },
		overlapping: [],
		...over
	});
const detailPath = `/v1/people/leave-requests/${U(20)}`;

beforeEach(() => {
	vi.stubGlobal(
		'IntersectionObserver',
		class {
			observe() {}
			disconnect() {}
		}
	);
	h.permissions = [];
	h.reads = {
		'/v1/people/leave-types': fake(ListLeaveTypesResponse, { items: [casual] }),
		'/v1/people/leave-balances': fake(LeaveBalancesResponse, {
			year: 2099,
			types: [casual],
			balances: [balance]
		})
	};
	h.post?.mockClear();
	h.patch?.mockClear();
});

describe('a leave request', () => {
	const open = () => show(LeaveRequestDetail, { id: U(20), types: [casual] });

	it('is approved by someone else who decides', async () => {
		h.permissions = [P.peopleLeaveApprove];
		h.reads[detailPath] = request();
		open();
		await press('Approve');
		await until(() =>
			expect(h.post).toHaveBeenCalledWith(`/v1/people/leave-requests/${U(20)}/approve`, {})
		);
	});

	it('is rejected with the reason typed', async () => {
		h.permissions = [P.peopleLeaveApprove];
		h.reads[detailPath] = request();
		open();
		await press('Reject');
		const dialog = await openDialog('Reject this leave');
		const reason = await shown<HTMLTextAreaElement>('textarea', '', dialog);
		reason.value = 'Quarter close';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		await press('Reject', dialog);
		await until(() =>
			expect(h.post).toHaveBeenCalledWith(`/v1/people/leave-requests/${U(20)}/reject`, {
				reason: 'Quarter close'
			})
		);
	});

	it('is withdrawn by its requester without a reason', async () => {
		h.reads[detailPath] = request({ membership_id: ME });
		open();
		await press('Withdraw');
		await until(() =>
			expect(h.post).toHaveBeenCalledWith(`/v1/people/leave-requests/${U(20)}/cancel`, {
				reason: ''
			})
		);
	});

	it('asks before cancelling approved leave', async () => {
		h.permissions = [P.peopleLeaveApprove];
		h.reads[detailPath] = request({ state: 'approved' });
		open();
		await press('Cancel leave');
		await openDialog('The days go back to the balance.');
		expect(h.post).not.toHaveBeenCalled();
	});
});

describe('the leave list', () => {
	it('opens a request beside it and offers Apply to one who may', async () => {
		h.permissions = [P.peopleLeaveApply, P.peopleLeaveApprove, P.peopleLeaveReadTeam];
		h.reads['/v1/people/leave-requests'] = fake(ListLeaveRequestsResponse, {
			items: [request()],
			has_more: false,
			next_cursor: ''
		});
		h.reads[detailPath] = request();
		show(LeaveApp);
		(await shown('button, a', 'Casual')).click();
		await shown('[data-testid="leave-detail"]', 'Family function');
		await press('Apply');
		const dialog = await openDialog('Apply for leave');
		await press('Send request', dialog);
		await until(() => expect(dialog.querySelector('[aria-invalid="true"]')).not.toBeNull());
		expect(h.post).not.toHaveBeenCalled();
	});
});

describe('a preview', () => {
	it('says what the days cost, the holidays skipped and why Go would refuse', async () => {
		h.reads['/v1/people/leave-previews'] = fake(LeavePreviewDto, {
			half_days: 3,
			unlimited: false,
			available_after_half_days: 1,
			holidays_in_range: [{ date: '2099-01-26', name: 'Republic Day' }],
			refusal_code: 'insufficient_balance'
		});
		show(LeavePreview, {
			values: {
				leave_type_id: casual.id,
				from_date: '2099-01-25',
				to_date: '2099-01-27',
				from_half: 'full',
				to_half: 'first_half',
				reason: ''
			}
		});
		const box = await shown('[data-testid="leave-preview"]', 'Republic Day');
		expect(box.textContent).toContain('Uses 1½ days; ½ day left after it');
		expect(box.textContent).toContain('Your balance does not cover this.');
	});
});

describe('leave types', () => {
	it('says the list was cut when Go has more', async () => {
		h.reads['/v1/people/leave-types'] = { items: [casual], has_more: true };
		show(LeaveTypesPanel);
		await shown('[data-testid="leave-types"]', 'there are more');
	});

	it('saves an edited type', async () => {
		h.permissions = [P.peopleConfigure];
		show(LeaveTypesPanel);
		(await shown<HTMLButtonElement>('[aria-label="Edit Casual"]')).click();
		await openDialog('Edit leave type');
		await type('quota_days', '15');
		await submit('leave-type-form');
		await until(() =>
			expect(h.patch).toHaveBeenCalledWith(
				`/v1/people/leave-types/${casual.id}`,
				expect.objectContaining({ code: 'CL', yearly_quota_half_days: 30 })
			)
		);
	});

	it('adds a type', async () => {
		h.permissions = [P.peopleConfigure];
		show(LeaveTypesPanel);
		await press('Add leave type');
		await openDialog('Add a leave type');
		await type('code', 'sl');
		await type('name', 'Sick');
		await type('quota_days', '6');
		await submit('leave-type-form');
		await until(() =>
			expect(h.post).toHaveBeenCalledWith(
				'/v1/people/leave-types',
				expect.objectContaining({ code: 'SL', yearly_quota_half_days: 12 })
			)
		);
	});

	it('stops offering a type only after asking', async () => {
		h.permissions = [P.peopleConfigure];
		show(LeaveTypesPanel);
		await shown('[data-testid="leave-types"]', 'Casual');
		await press('Deactivate');
		const dialog = await openDialog('Stop offering Casual?');
		await press('Stop offering', dialog);
		await until(() =>
			expect(h.post).toHaveBeenCalledWith(`/v1/people/leave-types/${casual.id}/deactivate`, {})
		);
	});
});

describe('balances', () => {
	it('lists the team and adjusts another member only', async () => {
		h.permissions = [P.peopleConfigure, P.peopleLeaveReadAll];
		h.reads['/v1/people/leave-balance-registers'] = fake(LeaveBalanceRegisterResponse, {
			year: 2099,
			types: [casual],
			items: [
				{
					member: { id: ME, name: 'Me Myself', designation: '', department: '' },
					balances: [balance]
				},
				{ member: { id: U(2), name: 'Asha Rao', designation: '', department: '' }, balances: [] }
			],
			has_more: false,
			next_cursor: ''
		});
		show(LeaveBalancesPanel);
		await shown('dl', '10 days left');
		(await shown<HTMLButtonElement>('[aria-label="Adjust Asha Rao"]')).click();
		expect(document.querySelector('[aria-label="Adjust Me Myself"]')).toBeNull();
		await openDialog("Adjust Asha Rao's balance");
		await type('days', '1');
		await type('reason', 'Worked a holiday');
		await submit('leave-adjust-form');
		await until(() => expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull());
		expect(h.post).not.toHaveBeenCalled();
	});
});
