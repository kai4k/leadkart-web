/**
 * A bulk import sends chunks of up to 500 rows through the BFF proxy, and a wide chunk passes adapter-node's 512K
 * default request body. Every place that starts the app server sets BODY_SIZE_LIMIT=1M: the deploy docs
 * (README, .env.example), the e2e servers and the live suite; the server checks it at start-up (`config.ts`). `tests/e2e/team-import.spec.ts` sends a ~900 kB chunk.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');

describe('BODY_SIZE_LIMIT is 1M wherever the app server starts', () => {
	it('the deploy docs set it', () => {
		expect(read('.env.example')).toMatch(/^BODY_SIZE_LIMIT=1M$/m);
		expect(read('README.md')).toMatch(/\| `BODY_SIZE_LIMIT` +\| production: yes, at least `1M` /);
	});

	it('the e2e app server sets it', () => {
		// read as text: the helper imports Playwright's test runner, which does not load under Vitest
		const env = read('tests/e2e/helpers/servers.ts');
		const body = env.slice(
			env.indexOf('export function e2eServerEnv'),
			env.indexOf('\n}\n', env.indexOf('export function e2eServerEnv'))
		);
		expect(body).toMatch(/BODY_SIZE_LIMIT: '1M'/);
	});

	it('the live suite sets it', () => {
		expect(read('playwright.live.config.ts')).toMatch(/BODY_SIZE_LIMIT: '1M'/);
	});
});
