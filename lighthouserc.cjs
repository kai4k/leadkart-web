/**
 * Lighthouse CI (`npm run test:lhci`, CI's `lighthouse` job): the lab gate of the size policy
 * (docs/performance/size-budget-policy.md). tests/lhci/lighthouse.spec.ts starts the built app against the e2e mock,
 * signs in, and runs `lhci collect` / `assert` / `upload` with this file; it passes the URLs and sets:
 *   LK_LH_PRESET  `mobile` (Lighthouse's default: Moto G Power, slow 4G, 4x CPU) or `desktop`
 *   LK_LH_COOKIE  the signed-in session's Cookie header (Lighthouse's documented way into a signed-in page)
 *   CHROME_PATH  Playwright's Chromium
 * Each URL runs 3 times; the assertion reads the median run. LCP and CLS are the Core Web Vitals thresholds
 * (web.dev: LCP <= 2.5 s, CLS <= 0.1) and fail the run, except mobile LCP, which warns for now (owner 2026-12-10:
 * "warn now, fix next"; it measured 6.0 s on Home and 6.2 s on Leads). It keeps the 2500 ms budget so the warning
 * shows the gap, and flips to error when the first-load performance task lands. TBT, the lab proxy for INP, warns
 * above Lighthouse's own "good" mark (200 ms).
 */
const median = { aggregationMethod: 'median' };
const desktop = process.env.LK_LH_PRESET === 'desktop';

module.exports = {
	ci: {
		collect: {
			numberOfRuns: 3,
			settings: {
				...(desktop ? { preset: 'desktop' } : {}),
				onlyCategories: ['performance'],
				// a container runs Chromium as a user without a sandbox, as Playwright does
				chromeFlags: '--headless=new --no-sandbox',
				...(process.env.LK_LH_COOKIE ? { extraHeaders: { Cookie: process.env.LK_LH_COOKIE } } : {})
			}
		},
		assert: {
			assertions: {
				'largest-contentful-paint': [
					desktop ? 'error' : 'warn',
					{ ...median, maxNumericValue: 2500 }
				],
				'cumulative-layout-shift': ['error', { ...median, maxNumericValue: 0.1 }],
				'total-blocking-time': ['warn', { ...median, maxNumericValue: 200 }]
			}
		},
		upload: { target: 'filesystem' }
	}
};
