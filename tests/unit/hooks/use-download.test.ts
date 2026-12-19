/** createDownload (W1 exports, Task 3): one file at a time, saved under Go's name, refusals said in our words. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { DownloadedFile } from '#lib/api/client.ts';
import { ApiError, DownloadCutOffError, describeError } from '#lib/api/errors.ts';
import { createDownload } from '#lib/hooks/use-download.svelte.ts';
import { inRoot } from './root.svelte.ts';

const toastMock = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('svelte-sonner', () => ({ toast: toastMock }));
const save = vi.hoisted(() => vi.fn());
vi.mock('#lib/utils/save-file.ts', () => ({ saveFile: save }));

const blob = new Blob(['a,b\n']);
const answered = (status: number, error: string, extra: object = {}, headers = {}) =>
	ApiError.fromResponse(new Response(null, { status, headers }), { error, ...extra });
const make = () => {
	const made = inRoot(createDownload);
	flushSync();
	return made;
};
const failing = (err: unknown) => () => Promise.reject(err);

beforeEach(() => {
	toastMock.error.mockReset();
	save.mockReset();
});

describe('createDownload', () => {
	it('saves the file under the name Go sent, else the fallback', async () => {
		const { value, dispose } = make();
		await value.start('csv', () => Promise.resolve({ blob, name: 'from-go.csv' }), 'own.csv');
		await value.start('csv', () => Promise.resolve({ blob, name: undefined }), 'own.csv');
		expect(save.mock.calls).toEqual([
			[blob, 'from-go.csv'],
			[blob, 'own.csv']
		]);
		dispose();
	});

	it('allows one download at a time and clears busy on failure', async () => {
		const { value, dispose } = make();
		let fail!: (err: unknown) => void;
		const first = value.start(
			'csv',
			() => new Promise<DownloadedFile>((_resolve, reject) => (fail = reject)),
			'own.csv'
		);
		expect(value.busy).toBe('csv');
		const second = vi.fn();
		await value.start('xlsx', second, 'own.xlsx');
		expect(second).not.toHaveBeenCalled();
		fail(new DownloadCutOffError(new TypeError('cut')));
		await first;
		expect(value.busy).toBeNull();
		expect(save).not.toHaveBeenCalled();
		dispose();
	});

	it('a 422 export_too_large toasts the row cap and saves nothing', async () => {
		const { value, dispose } = make();
		await value.start(
			'csv',
			failing(answered(422, 'export_too_large', { max_rows: 50000 })),
			'own.csv'
		);
		expect(toastMock.error).toHaveBeenCalledWith(
			'More than 50,000 rows: narrow the filters and try again.'
		);
		expect(save).not.toHaveBeenCalled();
		dispose();
	});

	it('a RateLimitError toasts the retry seconds', async () => {
		const { value, dispose } = make();
		const busy = answered(429, 'export_busy', {}, { 'retry-after': '5' });
		await value.start('csv', failing(busy), 'own.csv');
		expect(toastMock.error).toHaveBeenCalledWith('Other downloads are running: try again in 5 s');
		dispose();
	});

	it('only the export limit says other downloads are running', async () => {
		const { value, dispose } = make();
		const limited = answered(429, 'rate_limited', {}, { 'retry-after': '5' });
		await value.start('csv', failing(limited), 'own.csv');
		expect(toastMock.error).toHaveBeenCalledExactlyOnceWith(describeError(limited));
		expect(describeError(limited)).not.toMatch(/Other downloads/);
		dispose();
	});

	it('says "cut off" only for a file that had started', async () => {
		const { value, dispose } = make();
		await value.start('csv', failing(new DownloadCutOffError(new TypeError('cut'))), 'own.csv');
		expect(toastMock.error).toHaveBeenLastCalledWith('The download was cut off: try again');
		const offline = ApiError.transport(new TypeError('Failed to fetch'));
		await value.start('csv', failing(offline), 'own.csv');
		expect(toastMock.error).toHaveBeenLastCalledWith(describeError(offline));
		expect(describeError(offline)).not.toMatch(/cut off/);
		dispose();
	});

	it('a refusal speaks its code, never the server message', async () => {
		const { value, dispose } = make();
		const refused = answered(403, 'impersonation_not_allowed', { message: 'from the server' });
		await value.start('csv', failing(refused), 'own.csv');
		expect(toastMock.error).toHaveBeenCalledWith('Not available during an impersonation session.');
		dispose();
	});

	it('aborts the running fetch when its owner is destroyed, and says nothing', async () => {
		const { value, dispose } = make();
		let seen!: AbortSignal;
		const running = value.start(
			'csv',
			(signal) => {
				seen = signal;
				return new Promise<DownloadedFile>((_resolve, reject) =>
					signal.addEventListener('abort', () => reject(signal.reason))
				);
			},
			'own.csv'
		);
		dispose();
		await running;
		expect(seen.aborted).toBe(true);
		expect(toastMock.error).not.toHaveBeenCalled();
		expect(save).not.toHaveBeenCalled();
	});
});
