import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../e2e/helpers/test';
import { signInAsTier } from '../e2e/helpers/sign-in';
import { resetMock, registerMocks, registerMock } from '../e2e/helpers/mock';
import { fakeUserDto, TEST_TENANT_ID } from '../e2e/helpers/fake-jwt';
import { handoverPreviewRead, holdingsReads, memberReads } from '../e2e/helpers/member-reads';
import { settleForScan } from '../e2e/helpers/settle';

/**
 * The mark-as-left dialog (ADR 0077) and a leaver's handover tray, with the dialog's every part drawn: the counts
 * tray, the radio group, the picker of a named receiver and the reports' manager. axe at WCAG 2.2 AA.
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

const LEAVER = fakeUserDto({
	membership_id: '00000000-0000-4000-8000-0000000003d1',
	person_id: '00000000-0000-4000-8000-0000000003d2',
	tenant_id: TEST_TENANT_ID,
	email: 'alice@acme.test',
	first_name: 'Alice',
	last_name: 'Anderson',
	status: 'active'
});

test.beforeEach(async ({ page }) => {
	await resetMock();
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions: ['tenant.admin', 'identity.users.view', 'identity.users.manage']
	});
	await registerMock({
		method: 'GET',
		path: '/api/v1/roles',
		status: 200,
		body: { roles: [], has_more: false }
	});
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: { users: [LEAVER], has_more: false }
		},
		{ method: 'GET', path: `/api/v1/users/${LEAVER.membership_id}`, status: 200, body: LEAVER },
		{
			method: 'GET',
			path: '/api/v1/users',
			query: { reports_to: LEAVER.membership_id },
			status: 200,
			body: { users: [], has_more: false }
		},
		handoverPreviewRead(LEAVER.membership_id),
		...memberReads(LEAVER.membership_id),
		...holdingsReads(LEAVER.membership_id, { leads: 40, tasks: 3 })
	]);
});

test('the mark-as-left dialog has no blocking a11y violation, with every field drawn', async ({
	page
}) => {
	await page.goto('/settings/users');
	await page.getByRole('button', { name: /Alice Anderson/ }).click();
	await page.getByRole('button', { name: 'Mark as left' }).click();
	await page.getByRole('radio', { name: /someone else/i }).check();
	await expect(page.getByTestId('handover-counts')).toBeVisible();
	await settleForScan(page);
	const { violations } = await new AxeBuilder({ page })
		.withTags(WCAG_TAGS)
		.include('[role="dialog"]')
		.analyze();
	const blocking = violations.filter((v) =>
		['critical', 'serious', 'moderate'].includes(v.impact ?? '')
	);
	expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
});
