/** An export is a job (ADR 0094): asked for, read, then its file taken; a refusal says what to do. */
import { waitLocale } from 'svelte-i18n';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { codeCopy } from '#lib/api/code-copy.ts';
import { describeError, ValidationError } from '#lib/api/api-errors.ts';
import { getExport, getExportFile, requestExport } from '#lib/api/export-jobs.ts';
import '#lib/i18n/index.ts';

beforeAll(async () => {
	await waitLocale('en');
});
afterEach(() => vi.unstubAllGlobals());

const ID = '00000000-0000-4000-8000-000000000001';
const answer = (response: Response) => {
	const fetch = vi.fn(() => Promise.resolve(response));
	vi.stubGlobal('fetch', fetch);
	return fetch;
};

describe('the export job gateway', () => {
	it('requestExport posts the filters and the format and returns the id', async () => {
		const fetch = answer(Response.json({ id: ID }, { status: 202 }));
		expect(
			await requestExport('/v1/crm/leads/export', { status: 'new', q: undefined, format: 'xlsx' })
		).toEqual({ id: ID });
		expect(fetch).toHaveBeenCalledWith(
			'/api/v1/crm/leads/export?status=new&format=xlsx',
			expect.objectContaining({ method: 'POST' })
		);
	});

	it('reads a job, and takes its file as the type of its format', async () => {
		answer(Response.json({ status: 'ready', format: 'xlsx', rows: 2, file_name: 'a.xlsx' }));
		expect((await getExport(ID)).format).toBe('xlsx');
		const fetch = answer(new Response('a'));
		const { blob } = await getExportFile(ID, 'xlsx');
		expect(fetch).toHaveBeenCalledWith(`/api/v1/exports/${ID}/file`, expect.anything());
		expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
	});

	it('maps a 422 export_too_large to ValidationError whose copy names max_rows', async () => {
		answer(Response.json({ error: 'export_too_large', max_rows: 100000 }, { status: 422 }));
		const err = await requestExport('/v1/crm/leads/export', {}).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ValidationError);
		expect(describeError(err)).toContain('1,00,000');
	});
});

describe('the export and report codes', () => {
	it.each([
		'export_pending_limit',
		'export_expired',
		'report_too_large',
		'invalid_period',
		'period_too_long',
		'invalid_return_period',
		'invalid_format',
		'member_not_found'
	])('%s has plain copy', (code) => {
		expect(codeCopy(code)).toBeTruthy();
	});
});
