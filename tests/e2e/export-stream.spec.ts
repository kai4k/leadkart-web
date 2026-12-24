/**
 * A file Go streams reaches the person through the built server (its compression and the real proxy): the body may
 * start long after the headers and is never buffered or cut by the BFF.
 */
import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, test } from './helpers/test';
import { registerMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { DEFAULT_UPSTREAM_TIMEOUT_MS } from '../../src/lib/api/timeouts';

/** Past the BFF's time to first byte: only a proxy that stops that clock at the headers lets the file through. */
const FIRST_CHUNK_MS = DEFAULT_UPSTREAM_TIMEOUT_MS + 2000;
const CHUNKS = ['table,challan_no\n', '4,JW-1\n', '4,JW-2\n'];

const EXPORT_ID = '00000000-0000-4000-8000-00000000e4e4';

async function askForTable4(page: Page) {
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions: ['purchase.jobwork.read', 'purchase.jobwork.export']
	});
	await registerMock({
		method: 'GET',
		path: '/api/v1/purchase/job-work-balances',
		status: 200,
		body: { items: [] }
	});
	await registerMock({
		method: 'GET',
		path: '/api/v1/purchase/job-work-challans',
		status: 200,
		body: { items: [], has_more: false }
	});
	await page.goto('/purchase/job-work');
	const period = page.getByRole('group', { name: 'Period, start date' });
	await period.locator('[data-segment="day"]').click();
	await page.keyboard.type('01042026');
	await page
		.getByRole('group', { name: 'Period, end date' })
		.locator('[data-segment="day"]')
		.click();
	await page.keyboard.type('30062026');
	await page.getByRole('button', { name: 'Export table 4 (CSV)' }).click();
	await page.getByRole('button', { name: 'Download file' }).click();
}

/** The ask, and the export the job has already made. */
async function registerReadyExport() {
	await registerMock({
		method: 'POST',
		path: '/api/v1/purchase/job-work-returns/export',
		query: { table: '4' },
		status: 202,
		body: { id: EXPORT_ID }
	});
	await registerMock({
		method: 'GET',
		path: `/api/v1/exports/${EXPORT_ID}`,
		status: 200,
		body: { status: 'ready', format: 'csv', file_name: 'export.csv', rows: 2 }
	});
}

const STREAMED = {
	method: 'GET' as const,
	path: `/api/v1/exports/${EXPORT_ID}/file`,
	status: 200,
	headers: {
		'content-type': 'text/csv',
		'content-disposition': 'attachment; filename="export.csv"'
	},
	chunks: CHUNKS,
	firstChunkDelayMs: FIRST_CHUNK_MS,
	chunkDelayMs: 1000
};

test.describe('a streamed export', () => {
	test(`whose body starts after ${FIRST_CHUNK_MS / 1000} s is saved whole`, async ({ page }) => {
		test.slow();
		await registerReadyExport();
		await registerMock(STREAMED);
		const download = page.waitForEvent('download', { timeout: 30_000 });
		await askForTable4(page);
		const file = await download;
		expect(file.suggestedFilename()).toBe('export.csv');
		expect(await readFile(await file.path(), 'utf8')).toBe(CHUNKS.join(''));
	});

	test('cut off half way saves nothing and says so', async ({ page, browserName }) => {
		// Playwright's WebKit on Windows (curl) reads a chunked body closed before its end as complete, from any
		// server; CI's Linux WebKit runs this.
		test.skip(
			browserName === 'webkit' && process.platform === 'win32',
			'WebKit/Windows engine quirk'
		);
		await registerReadyExport();
		await registerMock({
			...STREAMED,
			firstChunkDelayMs: 0,
			chunkDelayMs: 100,
			abortAfterChunks: 2
		});
		const saved: string[] = [];
		page.on('download', (download) => saved.push(download.suggestedFilename()));
		await askForTable4(page);
		await expect(page.getByText('The download was cut off: try again')).toBeVisible();
		expect(saved).toEqual([]);
	});
});
