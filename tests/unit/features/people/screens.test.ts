/** Daily reports, monthly reviews and Team today against a stubbed API: what opens and what each action sends. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	permissions: [] as string[],
	reads: {} as Record<string, unknown>,
	post: undefined as unknown as ReturnType<typeof vi.fn>,
	postJson: undefined as unknown as ReturnType<typeof vi.fn>,
	patch: undefined as unknown as ReturnType<typeof vi.fn>
}));

vi.mock('#lib/api/bff-client.ts', async (importOriginal) => {
	h.post = vi.fn(() => Promise.resolve(null));
	h.postJson = vi.fn(() => Promise.resolve({ id: '00000000-0000-4000-8000-000000000020' }));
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
			postJson: h.postJson,
			patch: h.patch
		}
	};
});
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/team/reviews')) };
});
vi.mock('$app/navigation', async (importOriginal) => {
	const { page } = await import('$app/state');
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
		capabilities: null,
		inTenantContext: true,
		can: (p: string) => h.permissions.includes(p),
		canAny: (...ps: string[]) => ps.some((p) => h.permissions.includes(p))
	}
}));

import {
	DailyReportDto,
	ListReportsResponse,
	ListReviewsResponse,
	ReportTodayDto,
	ReviewBoardResponse,
	ReviewDto,
	ReviewMonthSummaryDto,
	TeamTodayResponse
} from '#lib/api/generated/contract/people.ts';
import { P } from '#lib/features/auth/permissions.ts';
import DailyReportDetail from '#lib/features/daily-reports/components/DailyReportDetail.svelte';
import DailyReportsApp from '#lib/features/daily-reports/components/DailyReportsApp.svelte';
import ReviewDetail from '#lib/features/reviews/components/ReviewDetail.svelte';
import ReviewsApp from '#lib/features/reviews/components/ReviewsApp.svelte';
import TeamTodayApp from '#lib/features/team-today/components/TeamTodayApp.svelte';
import { fake } from '../../../support/fake/vitest.ts';
import { press, show, submit, type } from '../../helpers/mount-with-query.ts';
import { openDialog, shown, until } from '../../helpers/wait.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ME = U(1);
const report = (over: Record<string, unknown> = {}) =>
	fake(DailyReportDto, {
		id: U(20),
		membership_id: ME,
		member_name: 'Asha Rao',
		business_date: '2099-01-05',
		state: 'draft',
		notes: 'Visited two stores',
		plan: '',
		counts_unavailable: false,
		reviews: [],
		...over
	});
const review = (over: Record<string, unknown> = {}) =>
	fake(ReviewDto, {
		id: U(20),
		membership_id: U(2),
		member_name: 'Asha Rao',
		reviewer_name: 'Meena Iyer',
		month: '2099-01',
		state: 'draft',
		rating: 4,
		strengths: 'Follows up',
		...over
	});
const reportPath = `/v1/people/daily-reports/${U(20)}`;
const reviewPath = `/v1/people/reviews/${U(20)}`;

beforeEach(() => {
	vi.stubGlobal(
		'IntersectionObserver',
		class {
			observe() {}
			disconnect() {}
		}
	);
	h.permissions = [];
	h.reads = { '/v1/people/month-summary': fake(ReviewMonthSummaryDto) };
	h.post?.mockClear();
	h.postJson?.mockClear();
	h.patch?.mockClear();
});

describe('a daily report', () => {
	it('is submitted by its writer', async () => {
		h.permissions = [P.peopleReportsSubmit];
		h.reads[reportPath] = report();
		show(DailyReportDetail, { id: U(20) });
		await press('Submit');
		await until(() => expect(h.post).toHaveBeenCalledWith(`${reportPath}/submit`, {}));
	});

	it('is approved by a reviewer who is not its writer', async () => {
		h.permissions = [P.peopleReportsReview];
		h.reads[reportPath] = report({ membership_id: U(2), state: 'submitted' });
		show(DailyReportDetail, { id: U(20) });
		await press('Approve');
		const dialog = await openDialog('Approve this report?');
		await press('Approve', dialog);
		await until(() =>
			expect(h.post).toHaveBeenCalledWith(`${reportPath}/approve`, { comment: '' })
		);
	});

	it('is listed, opens beside the list, and a new one is saved as a draft', async () => {
		h.permissions = [P.peopleReportsSubmit, P.peopleReportsReview];
		h.reads['/v1/people/daily-reports'] = fake(ListReportsResponse, {
			items: [report()],
			has_more: false,
			next_cursor: ''
		});
		h.reads['/v1/people/daily-reports/today'] = fake(ReportTodayDto, {
			report_mode: 'optional',
			business_date: '2026-01-06',
			report: null
		});
		h.reads[reportPath] = report();
		show(DailyReportsApp);
		(await shown('button, a', 'Visited two stores')).click();
		await shown('[data-testid="daily-report-detail"]', 'Visited two stores');
		await press('Write report');
		await openDialog('Write report');
		await type('notes', 'Called five doctors');
		await submit('daily-report-form');
		await until(() =>
			expect(h.postJson).toHaveBeenCalledWith(
				'/v1/people/daily-reports',
				expect.objectContaining({ date: '2026-01-06', notes: 'Called five doctors' }),
				expect.anything()
			)
		);
	});
});

describe('a review', () => {
	it('is shared by its reviewer', async () => {
		h.permissions = [P.peopleReviewsWrite];
		h.reads[reviewPath] = review();
		show(ReviewDetail, { id: U(20) });
		await press('Share');
		await until(() => expect(h.post).toHaveBeenCalledWith(`${reviewPath}/share`, {}));
	});

	it('is acknowledged by its member, who never sees the private note', async () => {
		h.reads[reviewPath] = review({
			membership_id: ME,
			state: 'shared',
			manager_note: 'Do not show'
		});
		show(ReviewDetail, { id: U(20) });
		const detail = await shown('[data-testid="review-detail"]', 'Follows up');
		expect(detail.textContent).not.toContain('Do not show');
		await press('Acknowledge');
		const dialog = await openDialog('Acknowledge this review?');
		await press('Acknowledge', dialog);
		await until(() =>
			expect(h.post).toHaveBeenCalledWith(`${reviewPath}/acknowledge`, { comment: '' })
		);
	});

	it('is started from the board for a member without one', async () => {
		h.permissions = [P.peopleReviewsReadTeam, P.peopleReviewsWrite];
		h.reads['/v1/people/reviews/board'] = fake(ReviewBoardResponse, {
			items: [
				{
					member: { id: U(2), name: 'Asha Rao', designation: '', department: '' },
					state: 'none',
					review_id: undefined,
					rating: null
				}
			],
			has_more: false,
			next_cursor: ''
		});
		h.reads[reviewPath] = review();
		show(ReviewsApp);
		(await shown('button, a', 'Asha Rao')).click();
		await openDialog('Write review');
		await submit('review-form');
		await until(() =>
			expect(h.postJson).toHaveBeenCalledWith(
				'/v1/people/reviews',
				expect.objectContaining({ member: U(2), rating: null }),
				expect.anything()
			)
		);
	});

	it('shows a member without a team their own reviews', async () => {
		h.reads['/v1/people/reviews'] = fake(ListReviewsResponse, {
			items: [review({ membership_id: ME, state: 'shared' })],
			has_more: false,
			next_cursor: ''
		});
		show(ReviewsApp);
		await shown('[data-testid="my-reviews"]', 'Meena Iyer');
	});
});

describe('team today', () => {
	it('counts the day and opens a member beside the list', async () => {
		h.reads['/v1/people/team-today'] = fake(TeamTodayResponse, {
			items: [
				{
					member: { id: U(2), name: 'Asha Rao', designation: '', department: '' },
					status: 'working',
					started_at: '2099-01-05T04:00:00Z',
					ended_at: null,
					worked_minutes: 90,
					report_state: 'submitted',
					tasks: { open: 3, overdue: 1, in_review: 0 },
					counts: null
				}
			],
			has_more: false,
			next_cursor: ''
		});
		show(TeamTodayApp);
		(await shown('button, a', 'Asha Rao')).click();
		const detail = await shown('[data-testid="team-today-detail"]', '3 open · 1 overdue');
		expect(detail.textContent).toContain('Asha Rao');
	});
});
