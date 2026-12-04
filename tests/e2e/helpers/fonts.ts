import type { Page } from '@playwright/test';

/**
 * "Companies" (the widest dock name, semibold) in the widest face the system stack can meet: DejaVu Sans, which
 * Linux desktops resolve `system-ui` to. Measured 2026-12-04 in Chromium, WebKit and Firefox: DejaVu Sans
 * 6.18-6.19em, Noto Sans 5.52em, Arial / Liberation Sans 5.39em, Segoe UI Variable 5.04-5.10em, Segoe UI 5.02em
 * (SF Pro not measured). The CI image has no DejaVu Sans, so a spec checks the room against this width instead.
 */
export const WIDEST_NAME_EM = 6.19;

/**
 * The widest face the CI image has: Arial's metrics (Liberation Sans), which WebKit resolves the stack to there
 * while Chromium finds a narrower `system-ui` (WenQuanYi Zen Hei). It is wider than Segoe UI and narrower than
 * Noto Sans and DejaVu Sans (above), so a fit that must hold in those also checks the room (`WIDEST_NAME_EM`).
 *
 * Set on `<html>` through the CSSOM: the page's CSP refuses an injected `<style>`, not a property set from
 * script. Call it after `goto`.
 */
export async function useWidestFace(page: Page): Promise<void> {
	await page.evaluate(() =>
		document.documentElement.style.setProperty('--font-sans', 'Arial, sans-serif')
	);
}
