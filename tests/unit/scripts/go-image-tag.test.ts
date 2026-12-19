/**
 * The live suite's Go images (`scripts/live/go-image-tag.mjs`) and the CI stack that runs them
 * (`tests/live/compose.ci.yml`, `.github/workflows/_live.yml`). The workflow runs only on GitHub; this is what can be
 * proven before it does.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import { main } from '../../../scripts/live/go-image-tag.mjs';

const COMMIT = '404e10221cca62684f42a8911e90c0313b45f877';

function deps(over: { read?: () => string; exists?: boolean } = {}) {
	const out: string[] = [];
	const errors: string[] = [];
	const run = vi.fn(() => over.exists ?? true);
	return {
		out,
		errors,
		run,
		io: {
			read: over.read ?? (() => JSON.stringify({ commit: COMMIT })),
			run,
			owner: 'Some-Owner',
			print: (line: string) => out.push(line),
			fail: (line: string) => errors.push(line)
		}
	};
}

describe('go-image-tag', () => {
	it('prints the short commit of SOURCE.json', () => {
		const d = deps();
		expect(main([], d.io)).toBe(0);
		expect(d.out).toEqual(['sha-404e102']);
		expect(d.run).not.toHaveBeenCalled();
	});

	it('fails without SOURCE.json', () => {
		const d = deps({
			read: () => {
				throw new Error('ENOENT');
			}
		});
		expect(main([], d.io)).toBe(1);
		expect(d.out).toEqual([]);
		expect(d.errors).toHaveLength(1);
	});

	it('refuses a commit that is not a full SHA before it reaches an image reference', () => {
		for (const commit of ['404e102', 'main', `${COMMIT};x`, COMMIT.toUpperCase()]) {
			const d = deps({ read: () => JSON.stringify({ commit }) });
			expect(main(['--check'], d.io)).toBe(1);
			expect(d.run).not.toHaveBeenCalled();
			expect(d.out).toEqual([]);
		}
	});

	it('--check fails when the manifest is missing', () => {
		const d = deps({ exists: false });
		expect(main(['--check'], d.io)).toBe(1);
		expect(d.errors).toEqual([
			`no Go image for SOURCE.json commit ${COMMIT}: regenerate against a pushed main head`
		]);
		expect(d.out).toEqual([]);
	});

	it('--check passes when it exists', () => {
		const d = deps();
		expect(main(['--check'], d.io)).toBe(0);
		// an image reference takes a lower-case owner only
		expect(d.run).toHaveBeenCalledWith('docker', [
			'manifest',
			'inspect',
			'ghcr.io/some-owner/leadkart-go-api:sha-404e102'
		]);
		expect(d.out).toEqual(['sha-404e102']);
	});
});

interface Service {
	image: string;
	ports?: string[];
	environment?: Record<string, string>;
}

describe('the live CI stack', () => {
	const compose = parse(readFileSync('tests/live/compose.ci.yml', 'utf8')) as {
		services: Record<string, Service>;
	};
	const workflow = readFileSync('.github/workflows/_live.yml', 'utf8');

	it('compose.ci.yml runs STAFF_MFA=required', () => {
		expect(compose.services.api!.environment!.LEADKART_IDENTITY__STAFF_MFA).toBe('required');
	});

	it('runs the four Go images of one tag', () => {
		for (const name of ['migrate', 'bootstrap', 'api', 'worker']) {
			expect(compose.services[name]!.image).toBe(
				`ghcr.io/\${GHCR_OWNER:-unset}/leadkart-go-${name}:\${GO_TAG:-unset}`
			);
		}
	});

	it('pins the images it does not build by digest', () => {
		for (const name of ['postgres', 'redis']) {
			expect(compose.services[name]!.image).toMatch(/@sha256:[0-9a-f]{64}$/);
		}
	});

	it('CI keeps no trace of a failed test, and uploads the page snapshots alone', () => {
		const config = readFileSync('playwright.live.config.ts', 'utf8');
		expect(config).toMatch(/trace: process\.env\.CI\s*\?\s*'off'/);
		expect(workflow).toContain('path: test-results/live/**/error-context.md');
		expect(workflow).not.toMatch(/path: test-results\/live\/\s*$/m);
	});

	it('the live job runs only once the Go images are declared, and does not gate CI yet', () => {
		const ci = parse(readFileSync('.github/workflows/ci.yml', 'utf8')) as {
			jobs: Record<string, { if?: string; needs?: string[] }>;
		};
		expect(ci.jobs.live!.if).toBe("${{ vars.LIVE_E2E == 'enabled' }}");
		expect(ci.jobs['ci-pass']!.needs).not.toContain('live');
	});

	it('checks the image before the stack starts, and always takes it down', () => {
		const check = workflow.indexOf('go-image-tag.mjs --check');
		const up = workflow.indexOf('up -d');
		expect(check).toBeGreaterThan(-1);
		expect(up).toBeGreaterThan(check);
		expect(workflow).toMatch(/if: always\(\)\n\s+run: docker compose .* down -v/);
	});

	it('every action is pinned by SHA, its release in the comment', () => {
		for (const line of workflow.split('\n').filter((l) => /^\s*(-\s+)?uses:/.test(l))) {
			if (/uses:\s+\.\//.test(line)) continue;
			expect(line).toMatch(/uses:\s+[\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
		}
	});
});
