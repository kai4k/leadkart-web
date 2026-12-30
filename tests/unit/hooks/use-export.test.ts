/** createExport (ADR 0094): ask, wait for the job, save the file once; every refusal said in our words. */
import { waitLocale } from 'svelte-i18n';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { ApiError, DownloadCutOffError } from '#lib/api/api-errors.ts';
import { createExport } from '#lib/hooks/use-export.svelte.ts';
import '#lib/i18n/index.ts';
import { inRoot } from './root.svelte.ts';

const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn() }));
vi.mock('svelte-sonner', () => ({ toast }));
const save = vi.hoisted(() => vi.fn());
vi.mock('#lib/utils/save-file.ts', () => ({ saveFile: save }));
const api = vi.hoisted(() => ({ getExport: vi.fn(), getExportFile: vi.fn() }));
vi.mock('#lib/api/export-jobs.ts', () => api);

const blob = new Blob(['a,b\n']);
const job = (status: string) => ({ status, format: 'csv', rows: 1, file_name: 'go.csv' });
const answered = (status: number, error: string, extra: object = {}) =>
	ApiError.fromResponse(new Response(null, { status }), { error, ...extra });
const make = () => {
	const made = inRoot(createExport);
	flushSync();
	return made;
};
const ask = () => Promise.resolve({ id: 'e1' });

beforeAll(async () => {
	await waitLocale('en');
});
beforeEach(() => {
	vi.useFakeTimers();
	vi.resetAllMocks();
	api.getExportFile.mockResolvedValue({ blob, name: undefined });
});
afterEach(() => vi.useRealTimers());

describe('createExport', () => {
	it('says it is preparing, then saves once the export turns ready', async () => {
		api.getExport.mockResolvedValueOnce(job('pending')).mockResolvedValueOnce(job('ready'));
		const { value, dispose } = make();
		const running = value.start('csv', ask);
		expect(value.busy).toBe('csv');
		await vi.advanceTimersByTimeAsync(0);
		expect(toast.info).toHaveBeenCalledWith(
			"We're preparing your file. We'll notify you when it's ready."
		);
		expect(save).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(2000);
		await running;
		expect(api.getExportFile).toHaveBeenCalledWith('e1', 'csv', expect.any(AbortSignal));
		expect(save.mock.calls).toEqual([[blob, 'go.csv']]);
		expect(value.busy).toBeNull();
		dispose();
	});

	it('allows one export at a time', async () => {
		const { value, dispose } = make();
		void value.start('csv', () => new Promise(() => {}));
		const second = vi.fn();
		await value.start('xlsx', second);
		expect(second).not.toHaveBeenCalled();
		dispose();
	});

	it.each([
		[
			'failed',
			() => api.getExport.mockResolvedValue(job('failed')),
			"We couldn't build your file. Export again."
		],
		[
			'expired',
			() => api.getExport.mockRejectedValue(answered(410, 'export_expired')),
			'This file is no longer kept. Ask for it again.'
		],
		[
			'cut off',
			() => {
				api.getExport.mockResolvedValue(job('ready'));
				api.getExportFile.mockRejectedValue(new DownloadCutOffError(new TypeError('cut')));
			},
			'The download was cut off: try again'
		]
	])('a %s export says so and saves nothing', async (_name, arrange, copy) => {
		arrange();
		const { value, dispose } = make();
		await value.open('e1');
		expect(toast.error).toHaveBeenCalledWith(copy);
		expect(save).not.toHaveBeenCalled();
		expect(value.busy).toBeNull();
		dispose();
	});

	it('a refused ask toasts its code and never polls', async () => {
		const { value, dispose } = make();
		await value.start('csv', () => Promise.reject(answered(429, 'export_pending_limit')));
		expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('still being made'));
		expect(api.getExport).not.toHaveBeenCalled();
		dispose();
	});

	it('stops polling when its owner is destroyed', async () => {
		api.getExport.mockResolvedValue(job('pending'));
		const { value, dispose } = make();
		const running = value.open('e1');
		await vi.advanceTimersByTimeAsync(0);
		dispose();
		await vi.advanceTimersByTimeAsync(6000);
		await running;
		expect(api.getExport).toHaveBeenCalledOnce();
		expect(toast.error).not.toHaveBeenCalled();
		expect(save).not.toHaveBeenCalled();
	});
});
