import type { Page } from '@playwright/test';

/**
 * The widest face the system font stack meets: Arial's metrics (Liberation Sans on Linux, which WebKit resolves
 * the stack to there, while Chromium finds a narrower `system-ui`). A fit that holds in it holds for the faces
 * people get (SF Pro, Segoe UI, Roboto are no wider), so a spec pins it in every browser, not only in WebKit.
 *
 * Set on `<html>` through the CSSOM (the page's CSP refuses an injected `<style>`, not a property set from script;
 * a stylesheet URL would meet the service worker, which page routes do not see in WebKit). Call it after `goto`.
 */
export async function useWidestFace(page: Page): Promise<void> {
	await page.evaluate(() =>
		document.documentElement.style.setProperty('--font-sans', 'Arial, sans-serif')
	);
}
