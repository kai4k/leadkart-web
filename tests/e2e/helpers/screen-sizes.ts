// Plain data, no Playwright fixtures: the configs read the floor from here (playwright.config.ts,
// playwright.live.config.ts), and screens.ts re-exports it with the checks.

/**
 * Screen-fit samples (owner rule, 2026-12-10, replacing the 1280 x 585 floor of 2026-11-26): "we will target the
 * lowest resolution on Desktop which is 1280 * 768, rest for screens below we can go with mobile screen or tablet
 * view and make it responsive". At any viewport from 1280 x 768 up a page needs no document scroll; below it (shorter
 * than 768 or narrower than 1280) it is the tablet or phone view: the page may scroll, but nothing scrolls sideways,
 * nothing is clipped and every control is reachable.
 *
 * These are TEST SAMPLES of that promise, not design targets: the layout is one fluid layout and never knows which
 * screen it is on. The sizes are CSS viewports (the browser area after the taskbar and the browser's own bars), and
 * scaling only changes the CSS viewport, so no sample carries a device scale factor.
 *
 *   1280 x 768    the floor: the smallest desktop the promise covers
 *   1920 x 945    FHD 24" monitor at 100%
 *   2048 x 1010   2K 27" monitor at 125%
 *   2560 x 1305   4K 27" monitor at 150%
 *
 * Reuse this list in every page's fit test, with `expectScreenFits` below, naming the content the page must show.
 */
export const FIT_SCREENS = [
	{ name: '1280 x 768', width: 1280, height: 768 },
	{ name: '1920 x 945', width: 1920, height: 945 },
	{ name: '2048 x 1010', width: 2048, height: 1010 },
	{ name: '2560 x 1305', width: 2560, height: 1305 }
] as const;

/** The floor as a viewport: every behaviour project's default (playwright.config.ts, playwright.live.config.ts). */
export const FLOOR_VIEWPORT = { width: FIT_SCREENS[0].width, height: FIT_SCREENS[0].height };

/**
 * Below the floor (the `short` screen, src/app.css): the page may scroll, so these are checked with
 * `expectScreenReachable` instead. Every fit test runs them too.
 *
 *   1280 x 585    FHD 14" laptop at 150%
 *   1536 x 730    FHD 15.6" laptop at 125%
 */
export const SHORT_SCREENS = [
	{ name: '1280 x 585', width: 1280, height: 585 },
	{ name: '1536 x 730', width: 1536, height: 730 }
] as const;
