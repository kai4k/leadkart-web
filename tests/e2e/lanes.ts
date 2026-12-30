/**
 * Which lane each browser spec in tests/e2e/ belongs to, read by playwright.config.ts and pinned by
 * tests/unit/contract/e2e-lanes.test.ts (which fails if a spec is in no lane, in two, or listed but absent).
 *
 * A spec's lane decides who runs it, and the three lanes are the whole file list — there is no fourth place a
 * spec can hide.
 *
 *   JOURNEY  a real multi-step user path through the wired app: the test arrives or signs in, then moves through
 *            more than one screen or step, and asserts the outcome of that path. Cross-browser (chromium,
 *            firefox, webkit) — a form or a dialog behaves differently on each engine.
 *   RENDER   loads a page or a component and asserts what is rendered, laid out, computed, focused, scrolled or
 *            announced: geometry, token and material values, axe scans, a widget's keyboard model, screen fit,
 *            media-query reflow, forced colours. Chromium only: these read values the engine computes, and the
 *            same rationale as the `visual` project applies (tests/visual says it in full).
 *   BFF      asserts the server/HTTP boundary: status codes, headers, cookies, proxy and redirect behaviour, the
 *            SSR HTML string, rate limiting, body caps, capability guards, cache rules, request counts. Chromium
 *            only — a browser is a convenience here, not the subject.
 *
 * A spec whose file mixes purposes takes the lane of what it mostly is. Several journey specs carry a trailing
 * "fit" describe (screen geometry); they stay journeys, cross-browser, because the flow around it is the point.
 */

export const JOURNEY_SPECS = [
	'ac4-actions',
	'ac4-lists',
	'account-recovery',
	'account-self-service',
	'approvals',
	'audit-filters',
	'auth-mfa',
	'auth-must-change-and-lockout',
	'choose-company',
	'cmd-k-search',
	'company-settings',
	'completeness',
	'contact-actions',
	'credit',
	'customer-statement',
	'dispatch',
	'dispatch-list',
	'document-settings',
	'drug-licences',
	'exports',
	'reports',
	'follow-ups',
	'g4e-lifecycle',
	'gst-rates',
	'hierarchy',
	'impersonation-offers',
	'import-inbox',
	'inventory',
	'invoices',
	'leads',
	'leads-bulk',
	'leads-import',
	'leads-list',
	'leads-phone-search',
	'leaver-book',
	'leaver-handover',
	'legal-fit',
	'marketplace',
	'new-menu',
	'new-param-in-app',
	'notifications',
	'operator-impersonation',
	'operator-people-management',
	'orders',
	'org-hierarchy',
	'page-filters',
	'payments',
	'permission-requests',
	'purchase',
	'purchase-writes',
	'record-search',
	'scope-cross-tab',
	'signin-captcha',
	'stock-counts',
	'stock-list',
	'supply',
	'targets',
	'tasks-list',
	'team',
	'team-activation',
	'team-import',
	'team-states',
	'tenant-roles-management',
	'tenant-user-management',
	'workbook-book-import',
	'workbook-import'
] as const;

export const RENDER_SPECS = [
	'action-form',
	'app-frame-reflow',
	'auth-family',
	'auth-fit',
	'auth-world-scene',
	'context-banner-fit',
	'data-table',
	'date-pickers',
	'dock',
	'form-surfaces',
	'home',
	'hover-lift',
	'keyboard-lists',
	'lazy-page-retry',
	'leads-distribution',
	'list-toolbar',
	'look-and-feel',
	'material-budget',
	'material-fallbacks',
	'materials-computed',
	'notifications-poll',
	'people-admin-fit',
	'private-utilities',
	'role-aware-shell',
	'role-hierarchy',
	'scope-tree-fit',
	'screen-reachability-check',
	'settings-frame',
	'shell-corrections',
	'shell-positions',
	'shell-reflow',
	'tabbar',
	'tenant-context-banner',
	'tenant-default-policy',
	'tenant-settings',
	'tokens-parity',
	'tokens-probe',
	'topbar-crumb'
] as const;

export const BFF_SPECS = [
	'brand',
	'client-address',
	'client-errors',
	'dev-pages-gate',
	'documents-actions',
	'export-stream',
	'first-screen-ssr',
	'hover-preload',
	'known-browser',
	'locale-ssr',
	'mock-guard',
	'operator-scope-reason',
	'operator-tenant-management',
	'preferences-ssr',
	'private-caches',
	'probe-paths',
	'proxy-hardening',
	'public-site-url-ssr',
	'rate-limited-pages',
	'request-budget',
	'security-headers',
	'server-capability-guards',
	'session-refresh',
	'session-replaced',
	'shared-document',
	'ssr-isolation',
	'upload-body-limits'
] as const;

/** The `perf` project's specs (frame timings under CPU throttling), named by pattern so they never join a lane. */
export const PERF_SPEC_PATTERN = /[.]perf[.]spec[.]ts$/;

/** A Playwright `testMatch` for a lane, relative to the project's testDir. */
export const laneMatch = (names: readonly string[]): string[] =>
	names.map((name) => `**/${name}.spec.ts`);
