import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { expect, test } from '../e2e/helpers/servers';
import { registerMocks } from '../e2e/helpers/mock';
import { HOME_GREETING, signInAsTier, type SignInOpts } from '../e2e/helpers/sign-in';
import { TEST_TENANT_ID } from '../e2e/helpers/fake-jwt';
import { fakeLead, fakePage } from '../support/fake/playwright.ts';
import { KEY_ROUTES } from '../../scripts/size/key-routes.mjs';

/**
 * Lighthouse CI on the key routes (`npm run test:lhci`; the policy: docs/performance/size-budget-policy.md). The routes
 * are scripts/size/key-routes.mjs, the same list whose first load `npm run size:critical` caps. This
 * worker's BFF runs the production build against its mock Go API (helpers/servers.ts); Playwright signs in through the
 * form, and Lighthouse (lighthouserc.cjs) loads each route 3 times per preset with that session's cookies, asserting
 * the median run: LCP above 2.5 s (desktop; mobile warns until the first-load performance task lands) or CLS above
 * 0.1 fails, TBT above 200 ms warns.
 *
 *   /signin       the first page anyone loads (signed out)
 *   /home         the owner's Home (the heaviest board)
 *   /leads/all    a list app, a page of leads
 */

const OWNER: SignInOpts = { tier: 'tenant-admin', permissions: ['tenant.admin'] };
const PRESETS = ['mobile', 'desktop'] as const;
const LHCI = createRequire(import.meta.url).resolve('@lhci/cli/src/cli.js');
const LHCI_DIR = '.lighthouseci';

/** Runs `lhci <args>` with `env` on top of this process's; resolves its exit code and output. */
function lhci(
	args: string[],
	env: Record<string, string>
): Promise<{ code: number; output: string }> {
	return new Promise((resolve, reject) => {
		const child = spawn(process.execPath, [LHCI, ...args], {
			env: { ...process.env, CHROME_PATH: chromium.executablePath(), ...env },
			stdio: ['ignore', 'pipe', 'pipe'],
			windowsHide: true
		});
		let output = '';
		child.stdout.on('data', (d: Buffer) => (output += d.toString()));
		child.stderr.on('data', (d: Buffer) => (output += d.toString()));
		child.once('error', reject);
		child.once('close', (code) => resolve({ code: code ?? 1, output }));
	});
}

type Run = { path: string; lcp: number; cls: number; tbt: number };

/** The saved Lighthouse runs: the path each ended on (a run sent elsewhere measured the wrong page) and its metrics. */
function savedRuns(): Run[] {
	return readdirSync(LHCI_DIR)
		.filter((f) => /^lhr-[\d-]+\.json$/.test(f))
		.map((f) => {
			const lhr = JSON.parse(readFileSync(join(LHCI_DIR, f), 'utf8'));
			const metric = (id: string): number => lhr.audits[id].numericValue;
			return {
				path: new URL(lhr.finalDisplayedUrl).pathname,
				lcp: metric('largest-contentful-paint'),
				cls: metric('cumulative-layout-shift'),
				tbt: metric('total-blocking-time')
			};
		});
}

/** One line per path: the median of its runs' LCP, CLS and TBT (what the assertions judge). */
function medians(runs: Run[]): string {
	const median = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
	return [...new Set(runs.map((r) => r.path))]
		.sort()
		.map((path) => {
			const of = runs.filter((r) => r.path === path);
			const lcp = median(of.map((r) => r.lcp)).toFixed(0);
			const cls = median(of.map((r) => r.cls)).toFixed(3);
			const tbt = median(of.map((r) => r.tbt)).toFixed(0);
			return `  ${path.padEnd(12)} LCP ${lcp} ms  CLS ${cls}  TBT ${tbt} ms  (median of ${of.length})`;
		})
		.join('\n');
}

for (const preset of PRESETS) {
	test(`Lighthouse, ${preset}: sign-in, Home and Leads meet LCP and CLS`, async ({
		page,
		baseURL
	}, testInfo) => {
		test.setTimeout(10 * 60_000);
		await signInAsTier(page, OWNER);
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: fakePage(() => fakeLead({ tenant_id: TEST_TENANT_ID }), 25, { sort: 'created:desc' })
			}
		]);
		// what Lighthouse will load is the page itself, not an error or a bounce to sign-in
		await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
		await page.goto('/leads/all');
		await expect(page.getByTestId('leads-list')).toBeVisible();
		const cookie = (await page.context().cookies(baseURL))
			.map((c) => `${c.name}=${c.value}`)
			.join('; ');

		const env = { LK_LH_PRESET: preset };
		const urls = (signedIn: boolean) =>
			KEY_ROUTES.filter((r) => r.signedIn === signedIn).map((r) => `--url=${baseURL}${r.path}`);
		const runs = [
			await lhci(['collect', ...urls(false)], env),
			await lhci(['collect', '--additive', ...urls(true)], { ...env, LK_LH_COOKIE: cookie })
		];
		for (const run of runs) expect(run.code, run.output).toBe(0);
		const saved = savedRuns();
		expect(saved.map((r) => r.path).sort()).toEqual(
			KEY_ROUTES.flatMap((r) => Array<string>(3).fill(r.path)).sort()
		);

		const assert = await lhci(['assert'], env);
		await lhci(['upload', `--outputDir=${join(LHCI_DIR, preset)}`], env);
		const summary = `Lighthouse (${preset}):\n${medians(saved)}\n${assert.output}`;
		await testInfo.attach(`lhci-${preset}.txt`, { body: summary });
		console.log(`\n${summary}`);
		expect(assert.code, assert.output).toBe(0);
	});
}
