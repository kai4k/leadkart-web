/**
 * Every place that starts the app server sets BODY_SIZE_LIMIT=24M: adapter-node refuses a larger body with a bare 413
 * before the app sees it, so its limit must let the largest upload through (24 MiB, `#lib/server/body-limits.ts`); the
 * per-path table is the real limit (every route but an upload keeps 1 MiB; a bulk import chunk is up to 960,000
 * bytes). The deploy docs (README, .env.example), the e2e servers, the live suite and the image smoke set it; the
 * server checks it at start-up (`config.ts`). `tests/e2e/team-import.spec.ts` sends a ~900 kB chunk and
 * `tests/e2e/upload-body-limits.spec.ts` the uploads.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LARGEST_BODY_LIMIT } from '#lib/server/body-limits.ts';

const read = (path: string) => readFileSync(path, 'utf8');

describe('BODY_SIZE_LIMIT is 24M wherever the app server starts', () => {
	it('is the largest upload cap', () => {
		expect(LARGEST_BODY_LIMIT).toBe(24 * 1024 * 1024);
	});

	it('the deploy docs set it', () => {
		expect(read('.env.example')).toMatch(/^BODY_SIZE_LIMIT=24M$/m);
		expect(read('README.md')).toMatch(/\| `BODY_SIZE_LIMIT` +\| production: yes, at least `24M` /);
	});

	it('the e2e app server sets it', () => {
		// read as text: the helper imports Playwright's test runner, which does not load under Vitest
		const env = read('tests/e2e/helpers/servers.ts');
		const body = env.slice(
			env.indexOf('export function e2eServerEnv'),
			env.indexOf('\n}\n', env.indexOf('export function e2eServerEnv'))
		);
		expect(body).toMatch(/BODY_SIZE_LIMIT: '24M'/);
	});

	it('the live suite sets it', () => {
		expect(read('playwright.live.config.ts')).toMatch(/BODY_SIZE_LIMIT: '24M'/);
	});

	it('the image smoke sets it', () => {
		expect(read('.github/workflows/_docker.yml')).toMatch(/-e BODY_SIZE_LIMIT=24M /);
	});
});
