import type { Page } from '@playwright/test';
import { BulkImportSupplierRow } from '../../src/lib/api/generated/openapi-zod.ts';
import { fake } from '../support/fake/playwright.ts';
import {
	cleanup,
	expect,
	expectClean,
	liveApi,
	liveName,
	ownClient,
	sessionState,
	signedInAsOwnPerson,
	test
} from './live-spec-actions.ts';
import { COMPANY, confirmItsYou, hydrated, scopeFingerprint } from './flows.ts';
import { importWorkbook, logLine, rowOf, workbookFile } from './import-flows.ts';
import { inOwnContext } from './session.ts';
import { pageSettled, trackRequests } from '../e2e/helpers/page-settled-waits.ts';

/**
 * LeadKart support imports a company's workbook inside an impersonation session (ADR 0081; Go BFF_API_CHANGES 5q
 * Task 5: the workbook import permissions have no platform equivalent, so staff import only as the impersonated
 * company, and Go records the import as support's: leadkart-go internal/common/authn/import_actor.go:16-27,
 * bulkimport.Actor.OperatorPersonID). The file's own staff person may find a company and impersonate it, nothing
 * else. The session is always ended. Serial: starting the session is its own test, so a regression there fails on its
 * own and never reads as the import's.
 */
signedInAsOwnPerson(import.meta.filename);
test.describe.configure({ mode: 'serial' });

const banner = (page: Page) => page.getByRole('region', { name: 'Impersonation session' });

/** Companies, pick the company, Impersonate, give the audited reason. Resolves with the banner showing. */
async function impersonate(page: Page): Promise<void> {
	await page.goto('/operator/tenants');
	await hydrated(page);
	await page
		.getByTestId('companies-list')
		.getByRole('button')
		.filter({
			has: page.locator('[data-part="title"]').filter({ hasText: new RegExp(`^${COMPANY}$`) })
		})
		.click();
	await page.getByRole('button', { name: 'Impersonate', exact: true }).click();
	const dialog = page.getByRole('dialog', { name: `Impersonate ${COMPANY}` });
	await dialog.getByLabel(/^Reason/).fill('live suite: import a workbook for the company');
	const start = dialog.getByRole('button', { name: 'Start impersonation' });
	await start.click();
	await confirmItsYou(page, start, banner(page));
	await expect(dialog).toBeHidden();
	await expect(banner(page)).toContainText(`Impersonating ${COMPANY}`);
}

/** End the session from the banner, when one is showing. */
async function endImpersonation(page: Page): Promise<void> {
	const shown = banner(page);
	if (!(await shown.isVisible())) return;
	await shown.getByRole('button', { name: 'End impersonation' }).click();
	await expect(shown).toBeHidden();
}

test('support starts an impersonation session of the company, and the banner says so', async ({
	page,
	diag
}) => {
	try {
		await impersonate(page);
	} finally {
		await endImpersonation(page);
	}
	// a read already on its way when the scope switches is refused by the BFF (409 scope_changed), never sent to Go
	expectClean(diag, {
		allow4xx: ['GET /api/v1/purchase/summary -> 409', 'GET /api/v1/data-completeness -> 409']
	});
});

// Needs the BFF to keep the impersonation session's tokens (owner, 2026-12-11: fixed in its own lane); until then the
// operator's own token reaches Go and this fails at the page's heading.
test('support imports a workbook from Settings → Import a workbook, and the log says it was support', async ({
	page,
	diag
}) => {
	test.setTimeout(120_000);
	await impersonate(page);
	try {
		await page.goto('/settings/import');
		await hydrated(page);
		await expect(
			page.getByRole('heading', { level: 1, name: 'Import a company workbook' })
		).toBeVisible();
		const file = `${liveName('support-book')}.xlsx`;
		const commits = await importWorkbook(
			page,
			workbookFile(file, {
				suppliers: [
					fake(BulkImportSupplierRow, {
						source_key: liveName('support-supplier'),
						kind: 'Packing',
						state: 'Punjab'
					})
				]
			})
		);
		const landed = commits.get('suppliers')!;
		expect(rowOf(landed).state).toBe('created');

		// the line is support's, never a member's (ImportLogEntry.by_support); Go writes it from the chunk's event, so
		// it is read once it is there, then the kind's import page shows it
		const api = liveApi(page, await scopeFingerprint(page, '/purchase/import/suppliers'));
		const line = await logLine(api, 'suppliers', landed.import_id, {
			file_name: file,
			by_support: true
		});
		// the session reads as the company: Go names the staff person to a platform operator only, never inside an
		// impersonation session (leadkart-go imports/ports/http.go callerIsStaff; ADR 0076)
		expect(line.operator_person_id).toBeUndefined();
		expect(line.actor_membership_id).toBeUndefined();
		await page.reload();
		const row = page
			.getByRole('table', { name: 'Past imports' })
			.getByRole('row')
			.filter({ hasText: file });
		await expect(row).toContainText('LeadKart support');
	} finally {
		await endImpersonation(page);
	}
	expectClean(diag);
});

test.afterAll(async ({ browser, baseURL }) => {
	// a session a failed test left open ends here (it would also expire on its own)
	await cleanup('the impersonation session', () =>
		inOwnContext(
			browser,
			{ baseURL, storageState: sessionState(test.info().file), extraHTTPHeaders: ownClient() },
			async (context) => {
				trackRequests(context);
				const page = await context.newPage();
				await page.goto('/operator/tenants');
				// the banner shows once the sessions are read
				await pageSettled(page);
				await endImpersonation(page);
			}
		)
	);
});
