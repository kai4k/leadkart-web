/** The attendance screens against a stubbed API: what each caller sees, and the request each action sends. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	permissions: [] as string[],
	reads: {} as Record<string, unknown>,
	post: undefined as unknown as ReturnType<typeof vi.fn>
}));

vi.mock('#lib/api/bff-client.ts', async (importOriginal) => {
	h.post = vi.fn(() => Promise.resolve(null));
	return {
		...(await importOriginal<Record<string, unknown>>()),
		api: {
			get: vi.fn((path: string) =>
				path in h.reads
					? Promise.resolve(h.reads[path])
					: Promise.reject(new Error(`unexpected read ${path}`))
			),
			post: h.post,
			postResource: h.post
		}
	};
});
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/team/attendance/corrections')) };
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
	CorrectionDto,
	DayRegisterResponse,
	ListCorrectionsResponse,
	ListSignInsResponse,
	MonthRegisterResponse,
	RegisterMemberDto
} from '#lib/api/generated/contract/people.ts';
import CorrectionDetail from '#lib/features/attendance/components/CorrectionDetail.svelte';
import CorrectionsApp from '#lib/features/attendance/components/CorrectionsApp.svelte';
import DayRegisterPanel from '#lib/features/attendance/components/DayRegisterPanel.svelte';
import MonthRegisterPanel from '#lib/features/attendance/components/MonthRegisterPanel.svelte';
import SignInList from '#lib/features/attendance/components/SignInList.svelte';
import { P } from '#lib/features/auth/permissions.ts';
import { businessDay } from '#lib/utils/business-time.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { installMatchMedia } from '../../helpers/match-media.ts';
import { press, show, submit, type } from '../../helpers/mount-with-query.ts';
import { openDialog, shown, until } from '../../helpers/wait.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ME = U(1);
const member = fake(RegisterMemberDto, {
	id: U(2),
	name: 'Asha Rao',
	designation: 'Executive',
	department: 'Sales'
});
const today = businessDay(new Date());
const correction = (over: Record<string, unknown> = {}) =>
	fake(CorrectionDto, {
		id: U(30),
		membership_id: U(2),
		requested_by: U(2),
		member_name: 'Asha Rao',
		business_date: today,
		reason: 'Phone was off',
		decision_reason: '',
		state: 'pending',
		started_at: `${today}T04:00:00Z`,
		requested_at: `${today}T05:00:00Z`,
		...over
	});
const detailPath = `/v1/people/attendance-corrections/${U(30)}`;

beforeEach(() => {
	installMatchMedia(1280);
	vi.stubGlobal(
		'IntersectionObserver',
		class {
			observe() {}
			disconnect() {}
		}
	);
	h.permissions = [];
	h.reads = {};
	h.post?.mockClear();
});

describe('a correction', () => {
	it('is approved or rejected by a manager', async () => {
		h.permissions = [P.peopleAttendanceManage];
		h.reads[detailPath] = correction();
		show(CorrectionDetail, { id: U(30) });
		await press('Approve');
		await until(() => expect(h.post.mock.calls[0]?.[0]).toBe(`${detailPath}/approve`));
		await press('Reject');
		const dialog = await openDialog('Reject this correction');
		const reason = await shown<HTMLTextAreaElement>('textarea', '', dialog);
		reason.value = 'Not on site';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		await press('Reject', dialog);
		await until(() =>
			expect(h.post.mock.calls[1]?.slice(0, 2)).toEqual([
				`${detailPath}/reject`,
				{ reason: 'Not on site' }
			])
		);
	});

	it('is withdrawn by its requester, who cannot decide it', async () => {
		h.permissions = [P.peopleAttendanceManage];
		h.reads[detailPath] = correction({ membership_id: ME, requested_by: ME });
		show(CorrectionDetail, { id: U(30) });
		await press('Withdraw');
		await until(() => expect(h.post.mock.calls[0]?.[0]).toBe(`${detailPath}/cancel`));
		expect(document.body.textContent).not.toContain('Approve');
	});
});

describe('the corrections list', () => {
	it('opens a correction beside it and sends a new request', async () => {
		h.permissions = [P.peopleAttendanceRecord, P.peopleAttendanceReadAll];
		h.reads['/v1/people/attendance-corrections'] = fake(ListCorrectionsResponse, {
			items: [correction()],
			has_more: false,
			next_cursor: ''
		});
		h.reads[detailPath] = correction();
		show(CorrectionsApp);
		(await shown('button, a', 'Waiting')).click();
		await shown('[data-testid="correction-detail"]', 'Phone was off');
		await press('Request');
		const dialog = await openDialog('Request a correction');
		await press('Send request', dialog);
		await until(() => expect(dialog.querySelector('[aria-invalid="true"]')).not.toBeNull());
		expect(h.post).not.toHaveBeenCalled();
	});
});

describe('the registers', () => {
	it('opens a member’s day and sends a correction for them', async () => {
		h.permissions = [P.peopleAttendanceRecord, P.peopleAttendanceManage];
		h.reads['/v1/people/attendance-registers'] = fake(DayRegisterResponse, {
			items: [
				{
					member,
					status: 'late',
					started_at: `${today}T05:00:00Z`,
					late_minutes: 30,
					worked_minutes: 90,
					first_sign_in_at: `${today}T04:50:00Z`
				}
			],
			has_more: false,
			next_cursor: ''
		});
		h.reads['/v1/people/sign-ins'] = fake(ListSignInsResponse, {
			items: [{ signed_in_at: `${today}T04:50:00Z` }],
			has_more: false,
			next_cursor: ''
		});
		show(DayRegisterPanel);
		(await shown('button, a', 'Asha Rao')).click();
		const sheet = await openDialog('Sign-ins');
		await shown('[data-testid="sign-ins"]', '', sheet);
		await press('Request a correction', sheet);
		await openDialog("Correct Asha Rao's day");
		await type('start', '09:30');
		await type('reason', 'Met a customer first');
		await submit('correction-form');
		await until(() =>
			expect(h.post).toHaveBeenCalledWith(
				'/v1/people/attendance-corrections',
				expect.objectContaining({ membership_id: U(2) })
			)
		);
	});

	it('shows a month as a code per day with its totals', async () => {
		h.permissions = [P.peopleAttendanceReadAll];
		h.reads['/v1/people/attendance-month-summaries'] = fake(MonthRegisterResponse, {
			items: [
				{
					member,
					present: 1,
					late: 0,
					half_days: 0,
					absent: 0,
					leave_days: 0,
					worked_minutes: 480,
					days: [{ date: today, status: 'present' }]
				}
			],
			has_more: false,
			next_cursor: ''
		});
		show(MonthRegisterPanel);
		await shown('[data-testid="month-register"]', 'Asha Rao');
		await shown('[data-testid="month-summary"]');
	});

	it('says when there are no sign-ins', async () => {
		h.reads['/v1/people/sign-ins'] = fake(ListSignInsResponse, {
			items: [],
			has_more: false,
			next_cursor: ''
		});
		show(SignInList);
		await shown('p, h2, h3', 'No sign-ins');
	});
});
