/** A list export: the format goes with the list's own query, and a refusal says what to do. */
import { waitLocale } from 'svelte-i18n';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { codeCopy } from '#lib/api/code-copy.ts';
import { describeError, ValidationError } from '#lib/api/errors.ts';
import { exportFile } from '#lib/api/export.ts';
import '#lib/i18n/index.ts';

beforeAll(async () => {
	await waitLocale('en');
});
afterEach(() => vi.unstubAllGlobals());

describe('exportFile', () => {
	it('sends format with the query and drops undefined values', async () => {
		const fetch = vi.fn(() => Promise.resolve(new Response('a', { status: 200 })));
		vi.stubGlobal('fetch', fetch);
		const { blob } = await exportFile('/v1/crm/leads/export', 'xlsx', {
			status: 'new',
			q: undefined
		});
		expect(fetch).toHaveBeenCalledWith(
			'/api/v1/crm/leads/export?status=new&format=xlsx',
			expect.anything()
		);
		expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
	});

	it('maps a 422 export_too_large to ValidationError whose copy names max_rows', async () => {
		vi.stubGlobal('fetch', () =>
			Promise.resolve(
				Response.json({ error: 'export_too_large', max_rows: 100000 }, { status: 422 })
			)
		);
		const err = await exportFile('/v1/crm/leads/export', 'csv', {}).catch((e: unknown) => e);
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
