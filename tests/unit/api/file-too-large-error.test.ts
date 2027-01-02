/**
 * The BFF's 413 `file_too_large` (program task X1, `#lib/server/body-limits.ts`) is a typed error carrying the path's
 * cap, so an upload form says how large a file may be without reading the message. Any other 413 stays a plain
 * ApiError.
 */
import { describe, expect, it } from 'vitest';
import { ApiError, FileTooLargeError } from '#lib/api/api-errors.ts';
import en from '../../../src/lib/i18n/locales/en.json';

const res = (status: number) => new Response(null, { status });

describe('413 file_too_large', () => {
	it('is a FileTooLargeError with the cap in bytes', () => {
		const err = ApiError.fromResponse(res(413), {
			error: 'file_too_large',
			message: 'The file is too large',
			max_bytes: 1_114_112
		});
		expect(err).toBeInstanceOf(FileTooLargeError);
		expect((err as FileTooLargeError).maxBytes).toBe(1_114_112);
		expect(err.status).toBe(413);
		expect(err.code).toBe('file_too_large');
	});

	it('without a usable max_bytes the cap is unknown, the error still typed', () => {
		for (const max of [undefined, -1, 1.5, '5']) {
			const err = ApiError.fromResponse(res(413), {
				error: 'file_too_large',
				// @ts-expect-error a string max_bytes is one of the unusable values
				max_bytes: max
			});
			expect(err).toBeInstanceOf(FileTooLargeError);
			expect((err as FileTooLargeError).maxBytes).toBeUndefined();
		}
	});

	it('has its sentence', () => {
		expect((en.errors.code as Record<string, string>).file_too_large).toBeTruthy();
	});

	it('another 413 is not a file error', () => {
		const err = ApiError.fromResponse(res(413), { error: 'body_too_large', max_bytes: 1_048_576 });
		expect(err).not.toBeInstanceOf(FileTooLargeError);
		expect(err.status).toBe(413);
	});
});
