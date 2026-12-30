import type { Locator, Page } from '@playwright/test';
import { animationsEnded } from './helpers/page-settled-waits';
import { test, expect } from './helpers/servers';
import { signInAsTier } from './helpers/sign-in';
import { resetMock, registerMock } from './helpers/mock';
import { LEAD, LEAD_OWNER_NAMES, setPrefs } from './helpers/materials';

/**
 * @perf  Annotation, Chromium only (CDP CPU throttling is not a GPU model: the owner repeats this on a real
 * mid-range Android at G12). The list is scrolled 40 px per animation frame for 3 s under 4x CPU throttling,
 * with transparency Glass and with Solid, and the frame deltas are recorded: p95 frame time and the share of frames
 * over 20 ms. The numbers go into the test annotations and NOTHING asserts on them: this runs in the `perf` Playwright
 * project (`npm run test:perf`), which CI's `--project=chromium` does not include, because two timing samples on a shared
 * runner can only fail through noise. The plan's target (glass's slow-frame share <= solid's + 5 points) is an annotation.
 * The hard budget is the LAYER COUNT (material-budget.spec.ts, in chromium).
 *
 * The plan names /data-table-bench (Task 24); that route does not exist yet, so the bench is the real /leads table
 * with 300 rows, the heaviest scrolling list in the app today. /signin measures the glass auth card over the STATIC
 * particles (GD22), idle and while the pointer sweeps across the marks (the only motion left on that page).
 */

test.skip(({ browserName }) => browserName !== 'chromium', 'CDP throttling is Chromium only');

type Frames = { p95: number; slowShare: number; frames: number };

/** The scroll container inside `list`. None is a bench that would measure a still page. */
const scrollerOf = (list: Locator) =>
	list.evaluateHandle((root: Element) => {
		const found = [root, ...root.querySelectorAll('*')].find(
			(el) =>
				el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)
		);
		if (!found) throw new Error('nothing scrolls the list');
		return found;
	});

async function measure(page: Page, list?: Locator): Promise<Frames> {
	const scroller = list ? await scrollerOf(list) : null;
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
	try {
		const deltas = await page.evaluate(
			(el) =>
				new Promise<number[]>((resolve) => {
					const out: number[] = [];
					let last = performance.now();
					const start = last;
					const step = (t: number) => {
						out.push(t - last);
						last = t;
						if (el) el.scrollTop += 40;
						if (t - start < 3000) requestAnimationFrame(step);
						else resolve(out.slice(1));
					};
					requestAnimationFrame(step);
				}),
			scroller
		);
		if (scroller) expect(await scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
		const sorted = [...deltas].sort((a, b) => a - b);
		const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
		return {
			p95,
			slowShare: (deltas.filter((d) => d > 20).length / Math.max(1, deltas.length)) * 100,
			frames: deltas.length
		};
	} finally {
		await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
	}
}

async function leadsPage(page: Page, transparency: string) {
	await resetMock();
	await setPrefs(page, { transparency });
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions: ['tenant.admin', 'crm.leads.read']
	});
	const items = Array.from({ length: 300 }, (_, i) =>
		LEAD(`00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, `Lead ${i + 1}`)
	);
	await registerMock({
		method: 'GET',
		path: '/api/v1/crm/leads',
		status: 200,
		body: { items, has_more: false, sort: 'created:desc' }
	});
	await registerMock(LEAD_OWNER_NAMES);
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/leads/all');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await expect(page.getByTestId('leads-list')).toBeVisible();
}

const note = (label: string, f: Frames) =>
	test.info().annotations.push({
		type: 'perf',
		description: `${label}: p95 ${f.p95.toFixed(1)} ms, ${f.slowShare.toFixed(1)}% of ${f.frames} frames over 20 ms`
	});

test.describe('scroll bench, 4x CPU throttle (annotation)', () => {
	test('the leads table: glass vs solid', async ({ page }) => {
		await leadsPage(page, 'glass');
		const glass = await measure(page, page.getByTestId('leads-list'));
		await leadsPage(page, 'off');
		const solid = await measure(page, page.getByTestId('leads-list'));
		note('table glass', glass);
		note('table solid', solid);
		// Over the plan's +5 point target (glass bars over a scrolling table): recorded, not failed. The CPU throttle is not a
		// GPU model; the owner's real-device check (G12) decides whether the bar blur stays.
		test.info().annotations.push({
			type: 'perf-target',
			description: `glass slow-frame share minus solid: ${(glass.slowShare - solid.slowShare).toFixed(1)} points (target <= 5): ${glass.slowShare <= solid.slowShare + 5 ? 'within' : 'OVER'}`
		});
	});

	test('the sign-in card over the static particles: glass vs solid, idle and pointer sweep', async ({
		page
	}) => {
		await resetMock();
		await page.setViewportSize({ width: 1280, height: 800 });
		const run = async (transparency: string, sweep: boolean) => {
			await setPrefs(page, { transparency });
			await page.goto('/signin');
			await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
			await animationsEnded(page);
			if (!sweep) return measure(page);
			let go = true;
			const mover = (async () => {
				let i = 0;
				while (go) {
					await page.mouse.move(100 + ((i * 37) % 1000), 100 + ((i * 53) % 600));
					i++;
				}
			})();
			const f = await measure(page);
			go = false;
			await mover;
			return f;
		};
		for (const sweep of [false, true]) {
			const glass = await run('glass', sweep);
			const solid = await run('off', sweep);
			note(`signin ${sweep ? 'sweep' : 'idle'} glass`, glass);
			note(`signin ${sweep ? 'sweep' : 'idle'} solid`, solid);
			// the same card, glass vs opaque, over a backdrop that does not drift: the plan's +5 points, as an annotation
			test.info().annotations.push({
				type: 'perf-target',
				description: `signin ${sweep ? 'sweep' : 'idle'}: glass slow-frame share minus solid ${(glass.slowShare - solid.slowShare).toFixed(1)} points (target <= 5): ${glass.slowShare <= solid.slowShare + 5 ? 'within' : 'OVER'}`
			});
		}
	});
});
