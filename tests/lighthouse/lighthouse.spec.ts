import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import lighthouse, { desktopConfig } from 'lighthouse';
import { expect, test } from '../e2e/helpers/servers';
import { registerMocks } from '../e2e/helpers/mock';
import { HOME_GREETING, signInAsTier, type SignInOpts } from '../e2e/helpers/sign-in';
import { TEST_TENANT_ID } from '../e2e/helpers/fake-jwt';
import { fakeLead, fakePage } from '../support/fake/playwright.ts';
import { KEY_ROUTES } from '../../scripts/size/key-routes.mjs';
import { judgeRuns } from '../../scripts/size/lighthouse-budgets.mjs';

/**
 * Lighthouse on the key routes (`npm run test:lighthouse`; the policy: docs/performance/size-budget-policy.md). The routes
 * are scripts/size/key-routes.mjs, the same list whose first load `npm run size:critical` caps. This
 * worker's BFF runs the production build against its mock Go API (helpers/servers.ts); Playwright signs in through the
 * form, and Lighthouse loads each route 3 times per preset (`mobile` is its default: Moto G Power, slow 4G, 4x CPU)
 * with that session's cookies. The median run is held to scripts/size/lighthouse-budgets.mjs.
 *
 *   /signin       the first page anyone loads (signed out)
 *   /home         the owner's Home (the heaviest board)
 *   /leads/all    a list app, a page of leads
 */

const OWNER: SignInOpts = { tier: 'tenant-admin', permissions: ['tenant.admin'] };
const PRESETS = ['mobile', 'desktop'] as const;
const REPORT_DIR = '.lighthouse';
const DEBUG_PORT = 9222;

/** One cold load in a fresh Chromium, as a visitor's first; writes its HTML report. */
async function measure(
	url: string,
	preset: (typeof PRESETS)[number],
	cookie: string,
	name: string
) {
	const browser = await chromium.launch({ args: [`--remote-debugging-port=${DEBUG_PORT}`] });
	try {
		const result = await lighthouse(
			url,
			{
				port: DEBUG_PORT,
				output: 'html',
				onlyCategories: ['performance'],
				...(cookie ? { extraHeaders: { Cookie: cookie } } : {})
			},
			preset === 'desktop' ? desktopConfig : undefined
		);
		const { lhr, report } = result!;
		expect(lhr.runtimeError?.message).toBeUndefined();
		mkdirSync(join(REPORT_DIR, preset), { recursive: true });
		writeFileSync(join(REPORT_DIR, preset, `${name}.html`), String(report));
		const metric = (id: string): number => lhr.audits[id]!.numericValue!;
		// the path it ended on: a run sent elsewhere measured the wrong page
		return {
			path: new URL(lhr.finalDisplayedUrl).pathname,
			lcp: metric('largest-contentful-paint'),
			cls: metric('cumulative-layout-shift'),
			tbt: metric('total-blocking-time')
		};
	} finally {
		await browser.close();
	}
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

		const runs = [];
		for (const [index, route] of KEY_ROUTES.entries()) {
			for (let i = 0; i < 3; i++) {
				const url = `${baseURL}${route.path}`;
				runs.push(
					await measure(url, preset, route.signedIn ? cookie : '', `route${index}-run${i}`)
				);
			}
		}
		expect(runs.map((r) => r.path)).toEqual(
			KEY_ROUTES.flatMap((r) => Array<string>(3).fill(r.path))
		);

		const { errors, warnings, summary } = judgeRuns(runs);
		const text = `Lighthouse (${preset}):\n${[summary, ...warnings.map((w) => `warn ${w}`)].join('\n')}`;
		await testInfo.attach(`lighthouse-${preset}.txt`, { body: text });
		console.log(`\n${text}`);
		expect(errors).toEqual([]);
	});
}
