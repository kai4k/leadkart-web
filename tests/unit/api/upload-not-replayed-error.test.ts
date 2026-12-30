/**
 * The proxy's 503 `upload_not_replayed` (program task X1): a streamed upload cannot be replayed after the session is
 * renewed, so the browser sends the file again. It is its own typed error with its own sentence, never "the service
 * is not reachable" (review prodweb-A-bff M3).
 */
import { describe, expect, it } from 'vitest';
import { ApiError, ServerError, UploadNotReplayedError } from '#lib/api/api-errors.ts';
import en from '../../../src/lib/i18n/locales/en.json';

const res = (status: number) => new Response(null, { status });

describe('503 upload_not_replayed', () => {
	it('is an UploadNotReplayedError, not a ServerError', () => {
		const err = ApiError.fromResponse(res(503), {
			error: 'upload_not_replayed',
			message: 'Your session renewed. Upload the file again.'
		});
		expect(err).toBeInstanceOf(UploadNotReplayedError);
		expect(err).not.toBeInstanceOf(ServerError);
		expect(err.status).toBe(503);
		expect(err.code).toBe('upload_not_replayed');
	});

	it('has its own sentence', () => {
		expect((en.errors.code as Record<string, string>).upload_not_replayed).toBe(
			'Your session renewed. Upload the file again.'
		);
	});

	it('another 503 is still a ServerError', () => {
		expect(ApiError.fromResponse(res(503), { error: 'refresh_unavailable' })).toBeInstanceOf(
			ServerError
		);
	});
});
