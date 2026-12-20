import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMock, registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeMemberHit, fakeWorkItem } from '../support/fake/playwright';

/**
 * The Tasks list: Go's filters and sort reach Go from the URL, a row opens beside the list, and the moves a task's
 * state and the caller's permissions allow are sent to Go.
 */

const LIST = '/api/v1/tasks/work-items';
const TASK_ID = '00000000-0000-4000-8000-0000000000c1';
const PERMISSIONS = ['tasks.work_items.read', 'tasks.work_items.manage'];
const HOLDER = '00000000-0000-4000-8000-0000000000d1';
const OTHER = '00000000-0000-4000-8000-0000000000d2';

const task = fakeWorkItem({
	id: TASK_ID,
	title: 'Call Gupta Pharma',
	state: 'pending',
	priority: 'high',
	lead_id: undefined,
	assigned_to_membership_id: HOLDER
});

async function open(page: Page, path: string, permissions: string[] = PERMISSIONS) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

const calls = async (method: string, path: string) =>
	(await listMockCalls()).filter((c) => c.method === method && c.path === path);

test.beforeEach(async () => {
	await resetMock();
	await registerMocks([
		{
			method: 'GET',
			path: LIST,
			status: 200,
			body: { items: [task], has_more: false, sort: 'due:asc' }
		},
		// the screen follows the order Go says it used, so a sorted read echoes its own
		{
			method: 'GET',
			path: LIST,
			query: { sort: 'priority:desc' },
			status: 200,
			body: { items: [task], has_more: false, sort: 'priority:desc' }
		},
		{ method: 'GET', path: `${LIST}/${TASK_ID}`, status: 200, body: task },
		{ method: 'POST', path: `${LIST}/${TASK_ID}/start`, status: 204 },
		{ method: 'GET', path: '/api/v1/users/names', status: 200, body: { names: [] } }
	]);
});

test.describe('Tasks list', () => {
	test('the URL filters and sort reach Go', async ({ page }) => {
		await open(page, '/tasks?state=pending&priority=high&open=true&sort=priority:desc');
		await expect(page.getByTestId('tasks-list').getByText('Call Gupta Pharma')).toBeVisible();
		await expect.poll(async () => (await calls('GET', LIST)).length).toBeGreaterThan(0);
		const sent = new URLSearchParams((await calls('GET', LIST)).at(-1)!.query);
		expect(sent.getAll('state')).toEqual(['pending']);
		expect(sent.getAll('priority')).toEqual(['high']);
		expect(sent.get('open')).toBe('true');
		expect(sent.get('sort')).toBe('priority:desc');
	});

	test('a row opens its task, and starting it is sent to Go', async ({ page }) => {
		await open(page, '/tasks');
		await page.getByTestId('tasks-list').getByText('Call Gupta Pharma').click();
		await expect(page).toHaveURL(new RegExp(`/tasks/${TASK_ID}`));
		const detail = page.getByTestId('task-detail');
		await expect(detail.getByRole('button', { name: 'Reassign' })).toHaveCount(0);
		await detail.getByRole('button', { name: 'Start' }).click();
		await expect.poll(async () => (await calls('POST', `${LIST}/${TASK_ID}/start`)).length).toBe(1);
	});

	test('a reader is offered no move and no new task', async ({ page }) => {
		await open(page, `/tasks/${TASK_ID}`, ['tasks.work_items.read']);
		const detail = page.getByTestId('task-detail');
		await expect(detail.getByRole('button', { name: 'Who has held it' })).toBeVisible();
		await expect(detail.getByRole('button', { name: 'Start' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'New task' })).toHaveCount(0);
	});

	test('open tasks show by default; All lifts it and says so in the URL', async ({ page }) => {
		await open(page, '/tasks');
		const lastOpen = async () =>
			new URLSearchParams((await calls('GET', LIST)).at(-1)?.query).get('open');
		await expect.poll(lastOpen).toBe('true');
		await page.getByRole('radio', { name: 'All' }).click();
		await expect(page).toHaveURL(/open=false/);
		await expect.poll(lastOpen).toBeNull();
	});

	test('a new task is sent to Go with its India due time', async ({ page }) => {
		await registerMock({
			method: 'POST',
			path: LIST,
			status: 201,
			body: { work_item_id: TASK_ID }
		});
		await open(page, '/tasks');
		await page.getByRole('button', { name: 'New task' }).click();
		const sheet = page.getByRole('dialog', { name: 'New task' });
		await sheet.getByRole('textbox', { name: 'Title' }).fill('Send the price list');
		await sheet.getByRole('button', { name: /Open calendar/ }).click();
		const calendar = page.locator('[data-slot="popover-content"]');
		await calendar.locator('select[aria-label="Year"]').selectOption('2030');
		await calendar.locator('select[aria-label="Month"]').selectOption({ label: 'Mar' });
		await calendar
			.locator('[data-bits-day]:not([data-outside-month])')
			.filter({ hasText: /^15$/ })
			.click();
		await sheet.getByRole('button', { name: 'Add task' }).click();
		await expect.poll(async () => (await calls('POST', LIST)).length).toBe(1);
		expect(JSON.parse((await calls('POST', LIST))[0].body)).toMatchObject({
			title: 'Send the price list',
			due_at: '2030-03-15T04:30:00.000Z'
		});
		await expect(sheet).toBeHidden();
	});

	test('cancelling needs a reason, which is sent', async ({ page }) => {
		await registerMock({ method: 'POST', path: `${LIST}/${TASK_ID}/cancel`, status: 204 });
		await open(page, `/tasks/${TASK_ID}`);
		await page.getByTestId('task-detail').getByRole('button', { name: 'Cancel task' }).click();
		const dialog = page.getByRole('alertdialog');
		const confirm = dialog.getByRole('button', { name: 'Cancel task' });
		await expect(confirm).toBeDisabled();
		await dialog.getByRole('textbox', { name: /Reason/ }).fill('Ordered already');
		await confirm.click();
		await expect(dialog).toBeHidden();
		const [sent] = await calls('POST', `${LIST}/${TASK_ID}/cancel`);
		expect(JSON.parse(sent.body)).toEqual({ reason: 'Ordered already' });
	});

	test('marking a task done is confirmed, then sent', async ({ page }) => {
		await registerMock({ method: 'POST', path: `${LIST}/${TASK_ID}/complete`, status: 204 });
		await open(page, `/tasks/${TASK_ID}`);
		await page.getByTestId('task-detail').getByRole('button', { name: 'Mark done' }).click();
		const dialog = page.getByRole('alertdialog');
		await dialog.getByRole('button', { name: 'Mark done' }).click();
		await expect(dialog).toBeHidden();
		expect(await calls('POST', `${LIST}/${TASK_ID}/complete`)).toHaveLength(1);
	});

	test('a task that finished meanwhile closes the question (409)', async ({ page }) => {
		await registerMock({
			method: 'POST',
			path: `${LIST}/${TASK_ID}/complete`,
			status: 409,
			body: { error: 'work_item_terminal' }
		});
		await open(page, `/tasks/${TASK_ID}`);
		await page.getByTestId('task-detail').getByRole('button', { name: 'Mark done' }).click();
		const dialog = page.getByRole('alertdialog');
		await dialog.getByRole('button', { name: 'Mark done' }).click();
		await expect
			.poll(async () => (await calls('POST', `${LIST}/${TASK_ID}/complete`)).length)
			.toBe(1);
		await expect(dialog).toBeHidden();
	});

	test('reassigning offers everyone but the holder, and sends the pick', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/users/search',
				status: 200,
				body: {
					members: [
						fakeMemberHit({ membership_id: HOLDER, display_name: 'Asha Rao' }),
						fakeMemberHit({ membership_id: OTHER, display_name: 'Asha Verma' })
					]
				}
			},
			{ method: 'POST', path: `${LIST}/${TASK_ID}/reassign`, status: 204 }
		]);
		await open(page, `/tasks/${TASK_ID}`, [...PERMISSIONS, 'tasks.work_items.reassign']);
		await page.getByTestId('task-detail').getByRole('button', { name: 'Reassign' }).click();
		const dialog = page.getByRole('dialog', { name: 'Reassign task' });
		await dialog.getByRole('combobox', { name: /New assignee/ }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Asha', { delay: 30 });
		await expect(page.getByRole('option', { name: /Asha Verma/ })).toBeVisible();
		await expect(page.getByRole('option', { name: /Asha Rao/ })).toHaveCount(0);
		await page.getByRole('option', { name: /Asha Verma/ }).click();
		await dialog.getByRole('button', { name: 'Reassign' }).click();
		await expect(dialog).toBeHidden();
		const [sent] = await calls('POST', `${LIST}/${TASK_ID}/reassign`);
		expect(JSON.parse(sent.body)).toEqual({ new_assignee_membership_id: OTHER });
	});
});
