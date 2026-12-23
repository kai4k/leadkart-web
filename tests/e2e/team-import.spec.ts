import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, type MockFixture } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { reviewTable } from './helpers/review-table';
import { ACME, enterAcme } from './helpers/enter-scope';
import {
	expectScreenFits,
	expectScreenReachable,
	FIT_SCREENS,
	SHORT_SCREENS
} from './helpers/screens';
import { fake, fakeRole } from '../support/fake/playwright';
import {
	BulkImportRowResult,
	ImportChunkRefusedProblem
} from '../../src/lib/api/generated/openapi-zod';

/**
 * Team: importing members from a file (Plan 2 web Task 12). The file's headers are the template's, so the columns
 * are recognised; the Role column matches the company's roles by name; Review dry-runs every row through
 * `POST /v1/users/bulk`; Approve commits the ready rows chunk after chunk; Done counts what was created. The mock
 * stands for Go; what the web sends is read back from the call log.
 */

const PERMISSIONS = [
	'tenant.admin',
	'identity.users.view',
	'identity.users.import',
	'identity.roles.view'
];
const ROLE_ID = '00000000-0000-4000-8000-0000000c0001';
const HEADERS = ['First name', 'Last name', 'Email', 'Role', 'Reports to (email)', 'Mobile'];

const BULK = '/api/v1/users/bulk';

type Body = {
	dry_run: boolean;
	last_chunk: boolean;
	import_id: string;
	file_name: string;
	rows: Array<{
		first_name: string;
		last_name: string;
		email: string;
		role_ids: string[];
		mobile?: string;
	}>;
};

/** `n` team members, every one with the Sales Rep role and no manager. */
function members(n: number, lastName = (i: number) => `Member ${i}`): string[][] {
	return Array.from({ length: n }, (_, i) => [
		`Asha${i}`,
		lastName(i),
		`asha.${i}@sunrise.example`,
		'Sales Rep',
		'',
		''
	]);
}

function csvFile(rows: string[][], name = 'team.csv') {
	const text = [HEADERS, ...rows].map((row) => row.join(',')).join('\n');
	return { name, mimeType: 'text/csv', buffer: Buffer.from(text, 'utf8') };
}

/** Go's verdict on the first `n` rows of a chunk: every one ready (a dry run) or created (a commit). */
const allOk = (n = 500) =>
	Array.from({ length: n }, (_, index) => fake(BulkImportRowResult, { index, ok: true }));

const answer = (results: unknown[], times?: number): MockFixture => ({
	method: 'POST',
	path: BULK,
	status: 200,
	headers: { 'cache-control': 'no-store' },
	body: { results },
	...(times ? { times } : {})
});

const bulkCalls = async () =>
	(await listMockCalls())
		.filter((c) => c.method === 'POST' && c.path === BULK)
		.map((c) => ({
			body: JSON.parse(c.body) as Body,
			commandId: c['x-command-id'],
			tenant: c['x-tenant-id']
		}));

/** Go's reads behind the import page and the Team page it links back to; every chunk answers ready / created. */
function pageReads(): MockFixture[] {
	return [
		{
			method: 'GET',
			path: '/api/v1/roles',
			status: 200,
			body: { has_more: false, roles: [fakeRole({ id: ROLE_ID, name: 'Sales Rep' })] }
		},
		{ method: 'GET', path: '/api/v1/imports', status: 200, body: { imports: [], has_more: false } },
		{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
		answer(allOk())
	];
}

async function openImport(page: Page, extra: MockFixture[] = []) {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMISSIONS });
	await registerMocks([...pageReads(), ...extra]);
	await page.goto('/settings/users/import');
	await page.waitForSelector('html[data-hydrated="true"]');
	await expect(page.getByRole('heading', { level: 1, name: 'Import team' })).toBeVisible();
}

/** The file in; its headers are the template's, so it opens on Values, where Check rows opens Review. */
async function uploadToReview(page: Page, file: ReturnType<typeof csvFile>) {
	await page.locator('input[type="file"]').setInputFiles(file);
	const check = page.getByRole('button', { name: 'Check rows' });
	await expect(check).toBeEnabled();
	await check.click();
	await expect(page.getByRole('table')).toBeVisible();
}

/** The page's back link to Team (the breadcrumb, before it, names Team too). */
const backLink = (page: Page) => page.getByRole('main').getByRole('link', { name: 'Team' }).last();

/** Review's count line (the visible one; a live region repeats it for screen readers). */
const summary = (page: Page) => page.getByText(/^[\d,]+ rows? · /).first();

const approve = (page: Page, n: string) => page.getByRole('button', { name: `Approve ${n}` });

/** The number on one of Done's cards ("Created", "Left out"…). */
const card = (page: Page, label: string) =>
	page
		.locator('dl', { has: page.getByText(label, { exact: true }) })
		.locator('dd')
		.first();

test.describe('Team: import members from a file', () => {
	test.describe.configure({ mode: 'parallel' });

	test('imports a CSV end to end', async ({ page }) => {
		await openImport(page);
		await uploadToReview(page, csvFile(members(3)));
		await expect(summary(page)).toHaveText('3 rows · 3 ready · 0 need a fix');

		await approve(page, '3').click();
		await expect(card(page, 'Created')).toHaveText('3');
		await expect(page.getByRole('link', { name: 'Open the team' })).toHaveAttribute(
			'href',
			/^\/settings\/users\?status=inactive&import=[0-9a-f-]{36}$/
		);

		const calls = await bulkCalls();
		expect(calls.map((c) => c.body.dry_run)).toEqual([true, false]);
		const [dryRun, commit] = calls;
		expect(commit.body.last_chunk).toBe(true);
		expect(commit.body.file_name).toBe('team.csv');
		expect(commit.body.import_id).toBe(dryRun.body.import_id);
		expect(commit.body.rows[0]).toMatchObject({
			first_name: 'Asha0',
			last_name: 'Member 0',
			email: 'asha.0@sunrise.example',
			role_ids: [ROLE_ID]
		});
		// a new id for every request: a dry run's verdicts are never replayed for the commit
		expect(dryRun.commandId).toMatch(/^[0-9a-f-]{36}$/);
		expect(commit.commandId).toMatch(/^[0-9a-f-]{36}$/);
		expect(commit.commandId).not.toBe(dryRun.commandId);
	});

	test('a row that needs a fix is edited in place', async ({ page }) => {
		const flagged = allOk(3);
		flagged[1] = fake(BulkImportRowResult, { index: 1, ok: false, errors: { email: ['invalid'] } });
		await openImport(page, [answer(flagged, 1)]);
		await uploadToReview(page, csvFile(members(3)));
		await expect(summary(page)).toHaveText('3 rows · 2 ready · 1 needs a fix');

		await page.getByRole('button', { name: 'Edit email, row 3' }).click();
		const editor = page.getByRole('dialog', { name: 'Edit email, row 3' });
		await editor.getByLabel('Email').fill('asha.one@sunrise.example');
		await editor.getByRole('button', { name: 'Save' }).click();

		await expect(summary(page)).toHaveText('3 rows · 3 ready · 0 need a fix');
		await expect(approve(page, '3')).toBeEnabled();
		const recheck = (await bulkCalls()).at(-1)!.body;
		expect(recheck.dry_run).toBe(true);
		expect(recheck.rows.map((r) => r.email)).toEqual(['asha.one@sunrise.example']);
	});

	// lane OW: the mobile travels as written; Go keeps a member whose mobile is no Indian mobile, without it (a warning),
	// and a mobile another member holds stops the row on its cell; a mobile twice in the file is caught here
	test('the Mobile column: sent as written, a warning said on the row, another member’s number on its cell', async ({
		page
	}) => {
		const verdicts = allOk(4);
		verdicts[1] = fake(BulkImportRowResult, { index: 1, ok: true, warnings: ['mobile_invalid'] });
		verdicts[2] = fake(BulkImportRowResult, {
			index: 2,
			ok: false,
			errors: { mobile: ['mobile_taken'] }
		});
		await openImport(page, [answer(verdicts, 1)]);
		const rows = members(5);
		rows[0][5] = '98765 00001';
		rows[1][5] = '12345';
		rows[2][5] = '9876500003';
		rows[4][5] = '+91 98765 00001';
		await uploadToReview(page, csvFile(rows));
		await expect(summary(page)).toHaveText('5 rows · 3 ready · 2 need a fix');
		await expect(
			page.getByRole('cell', {
				name: /^Ready Mobile is not an Indian mobile number: the member is added without it.$/
			})
		).toBeVisible();
		await expect(
			page.getByRole('cell', {
				name: /^Needs a fix Another member of your team already has this mobile./
			})
		).toBeVisible();
		await expect(
			page.getByRole('cell', { name: /^Needs a fix Mobile appears more than once in the file./ })
		).toBeVisible();

		const sent = (await bulkCalls()).flatMap((c) => c.body.rows);
		expect(sent.map((r) => r.mobile)).toEqual(['98765 00001', '12345', '9876500003', undefined]);

		// the cell is edited on the phone keypad and tidied as Go stores it
		await page.getByRole('button', { name: 'Edit mobile, row 4' }).click();
		const editor = page.getByRole('dialog', { name: 'Edit mobile, row 4' });
		const field = editor.getByLabel('Mobile');
		await expect(field).toHaveAttribute('type', 'tel');
		await field.fill('98765 00009');
		await field.blur();
		await expect(field).toHaveValue('+919876500009');
	});

	test('a row naming a role the company does not have is flagged here and never sent', async ({
		page
	}) => {
		await openImport(page);
		const rows = members(2);
		rows[1][3] = 'Area Head';
		await uploadToReview(page, csvFile(rows));
		await expect(summary(page)).toHaveText('2 rows · 1 ready · 1 needs a fix');
		await expect(
			page.getByRole('cell', { name: /^Needs a fix No such role in your company\./ })
		).toBeVisible();

		const sent = (await bulkCalls()).flatMap((c) => c.body.rows);
		expect(sent.map((r) => r.email)).toEqual(['asha.0@sunrise.example']);
		expect(sent.flatMap((r) => r.role_ids)).toEqual([ROLE_ID]);
	});

	test('a Role edited in Review to a company role the file never spelled is matched, and the row is ready', async ({
		page
	}) => {
		await openImport(page);
		const rows = members(1);
		rows[0][3] = 'Area Head';
		await uploadToReview(page, csvFile(rows));
		await expect(summary(page)).toContainText('1 needs a fix');

		await page.getByRole('button', { name: /Edit role, row 2/ }).click();
		const editor = page.getByRole('dialog', { name: 'Edit role, row 2' });
		const roles = editor.getByLabel('Role');
		await roles.press('Backspace');
		await roles.fill('  sales REP ');
		await roles.press('Enter');
		await editor.getByRole('button', { name: 'Save' }).click();

		await expect(approve(page, '1')).toBeEnabled();
		const recheck = (await bulkCalls()).at(-1)!.body;
		expect(recheck.dry_run).toBe(true);
		expect(recheck.rows.map((r) => r.role_ids)).toEqual([[ROLE_ID]]);
	});

	test('a refused chunk stops the import', async ({ page }) => {
		await openImport(page);
		await uploadToReview(page, csvFile(members(600)));
		await expect(summary(page)).toHaveText('600 rows · 600 ready · 0 need a fix');

		// the first commit is created, the second refused (a row of it fails: nothing of it was written)
		const refusedRows = allOk(100);
		refusedRows[0] = fake(BulkImportRowResult, {
			index: 0,
			ok: false,
			errors: { email: ['already_member'] }
		});
		await registerMocks([
			{
				method: 'POST',
				path: BULK,
				status: 422,
				body: fake(ImportChunkRefusedProblem, {
					error: 'import_chunk_refused',
					status: 422,
					results: refusedRows
				}),
				times: 1
			},
			answer(allOk(), 1)
		]);
		await approve(page, '600').click();

		await expect(
			page.getByText(
				'The import stopped at part 2: A row in it needs a fix. Rows before it were imported.'
			)
		).toBeVisible();
		await expect(card(page, 'Created')).toHaveText('500');

		const before = (await bulkCalls()).length;
		await page.getByRole('button', { name: 'Re-check and continue' }).click();
		// every row not created yet is dry-run again: the refused chunk's 100
		await expect
			.poll(async () =>
				(await bulkCalls()).slice(before).map((c) => [c.body.dry_run, c.body.rows.length])
			)
			.toEqual([[true, 100]]);
	});

	test('leaving with a draft asks first', async ({ page }) => {
		await openImport(page);
		await uploadToReview(page, csvFile(members(3)));

		const asked = new Promise<string>((done) =>
			page.once('dialog', (dialog) => {
				done(dialog.type());
				void dialog.accept();
			})
		);
		await backLink(page).click();
		expect(await asked).toBe('confirm');
		await page.waitForURL(/\/settings\/users$/);
	});

	test('declining the leave prompt on a phone keeps the page and the draft', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await openImport(page);
		await uploadToReview(page, csvFile(members(3)));
		await expect(summary(page)).toHaveText('3 rows · 3 ready · 0 need a fix');

		const asked = new Promise<void>((done) =>
			page.once('dialog', (dialog) => {
				void dialog.dismiss();
				done();
			})
		);
		await backLink(page).click();
		await asked;
		await expect(page).toHaveURL(/\/settings\/users\/import$/);
		await expect(summary(page)).toHaveText('3 rows · 3 ready · 0 need a fix');
		await expect(approve(page, '3')).toBeEnabled();
	});

	test('Download rows not imported', async ({ page }) => {
		await openImport(page);
		await uploadToReview(page, csvFile(members(3), 'north-zone.csv'));
		await expect(summary(page)).toHaveText('3 rows · 3 ready · 0 need a fix');
		await page.getByRole('button', { name: 'Leave out row 4' }).click();
		await approve(page, '2').click();
		await expect(card(page, 'Left out')).toHaveText('1');

		const [download] = await Promise.all([
			page.waitForEvent('download'),
			page.getByRole('button', { name: 'Download rows not imported' }).click()
		]);
		expect(download.suggestedFilename()).toBe('north-zone-not-imported.csv');
		const lines = readFileSync(await download.path(), 'utf8').split(/\r?\n/);
		await download.delete();
		expect(lines[0]).toContain('Error');
		expect(lines[1]).toContain('asha.2@sunrise.example');
	});

	test('the Review step fits from the floor up; at 1280 x 768 the table shows its header and 2 rows whole', async ({
		page
	}) => {
		await page.setViewportSize(FIT_SCREENS[0]);
		await openImport(page);
		await uploadToReview(page, csvFile(members(2000)));
		await expect(summary(page)).toHaveText('2,000 rows · 2,000 ready · 0 need a fix');
		for (const screen of FIT_SCREENS) {
			await test.step(screen.name, async () => {
				await page.setViewportSize(screen);
				await expectScreenFits(page, page.getByRole('row', { name: /Row 2\b/ }));
				if (screen !== FIT_SCREENS[0]) return;
				const table = await reviewTable(page);
				expect(table.head, 'the header row is whole in the table').toBe(true);
				expect(table.rows, 'rows whole in the table at the floor').toBeGreaterThanOrEqual(2);
			});
		}
	});

	test('below the floor the page scrolls and the Review table keeps its header and 3 rows whole', async ({
		page
	}) => {
		await page.setViewportSize(SHORT_SCREENS[0]);
		await openImport(page);
		await uploadToReview(page, csvFile(members(2000)));
		await expect(summary(page)).toHaveText('2,000 rows · 2,000 ready · 0 need a fix');
		for (const screen of SHORT_SCREENS) {
			await test.step(screen.name, async () => {
				await page.setViewportSize(screen);
				await expectScreenReachable(page, page.getByRole('row', { name: /Row 2\b/ }));
				await expect(approve(page, '2,000')).toBeInViewport();
				const table = await reviewTable(page);
				expect(table.head, 'the header row is in the table').toBe(true);
				expect(table.rows, 'rows whole in the table, unsqueezed').toBeGreaterThanOrEqual(3);
			});
		}
		await page.setViewportSize(SHORT_SCREENS[0]);
		const scrolls = await page.evaluate(() => {
			const s = document.querySelector('[data-shell="screen"]')!;
			return s.scrollHeight - s.clientHeight;
		});
		expect(
			scrolls,
			'at 1280 x 585 the screen scrolls instead of squeezing the sheet'
		).toBeGreaterThan(0);
	});

	// adapter-node refuses a body over BODY_SIZE_LIMIT (default 512K); a chunk may be up to 960,000 bytes
	test('a chunk of about 900 kB passes the BFF', async ({ page }) => {
		await openImport(page);
		const wide = 'x'.repeat(1_650);
		await uploadToReview(page, csvFile(members(500, () => wide)));
		await expect(summary(page)).toHaveText('500 rows · 500 ready · 0 need a fix');

		const [dryRun] = (await listMockCalls()).filter((c) => c.method === 'POST' && c.path === BULK);
		expect(dryRun.body.length).toBeGreaterThan(850_000);
		expect(dryRun.body.length).toBeLessThan(960_000);
	});

	test('operator scope imports through the scope route', async ({ page }) => {
		await enterAcme(page, {}, 1280);
		await registerMocks(pageReads());
		await page.goto('/operator/scope/members/import');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page).toHaveTitle(`Import team · ${ACME.display_name} · LeadKart`);
		await uploadToReview(page, csvFile(members(1)));
		await approve(page, '1').click();
		await expect(card(page, 'Created')).toHaveText('1');
		await expect(page.getByRole('link', { name: 'Open the team' })).toHaveAttribute(
			'href',
			/^\/operator\/scope\/members\?status=inactive&import=[0-9a-f-]{36}$/
		);

		const calls = await bulkCalls();
		expect(calls.map((c) => [c.body.dry_run, c.tenant])).toEqual([
			[true, ACME.id],
			[false, ACME.id]
		]);
	});
});
