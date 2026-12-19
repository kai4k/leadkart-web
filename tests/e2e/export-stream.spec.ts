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
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

async function askForTable4(page: Page) {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: ['purchase.jobwork.read'] });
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
	await page.getByRole('button', { name: 'Download table 4 (CSV)' }).click();
}

const streamed = (type: string, name: string) => ({
	method: 'GET' as const,
	path: '/api/v1/purchase/job-work-returns',
	query: { format: 'csv' },
	status: 200,
	headers: { 'content-type': type, 'content-disposition': `attachment; filename="${name}"` },
	chunks: CHUNKS,
	firstChunkDelayMs: FIRST_CHUNK_MS,
	chunkDelayMs: 1000
});

test.describe('a streamed export', () => {
	for (const [type, name] of [
		[XLSX, 'export.xlsx'],
		['text/csv', 'export.csv']
	] as const) {
		test(`whose body starts after ${FIRST_CHUNK_MS / 1000} s is saved whole (${name})`, async ({
			page
		}) => {
			test.slow();
			await registerMock(streamed(type, name));
			const download = page.waitForEvent('download', { timeout: 30_000 });
			await askForTable4(page);
			const file = await download;
			expect(file.suggestedFilename()).toBe(name);
			expect(await readFile(await file.path(), 'utf8')).toBe(CHUNKS.join(''));
		});
	}

	test('cut off half way saves nothing and says so', async ({ page }) => {
		await registerMock({
			...streamed('text/csv', 'export.csv'),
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
