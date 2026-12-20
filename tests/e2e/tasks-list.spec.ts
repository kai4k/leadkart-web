import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeWorkItem } from '../support/fake/playwright';

/**
 * The Tasks list: Go's filters and sort reach Go from the URL, a row opens beside the list, and the moves a task's
 * state and the caller's permissions allow are sent to Go.
 */

const LIST = '/api/v1/tasks/work-items';
const TASK_ID = '00000000-0000-4000-8000-0000000000c1';
const PERMISSIONS = ['tasks.work_items.read', 'tasks.work_items.manage'];

const task = fakeWorkItem({
	id: TASK_ID,
	title: 'Call Gupta Pharma',
	state: 'pending',
	priority: 'high',
	lead_id: undefined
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
});
