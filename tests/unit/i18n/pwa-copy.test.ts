import { describe, expect, it } from 'vitest';
import en from '#lib/i18n/locales/en.json';

/**
 * The service worker precaches the shell and shows `offline.html` for a navigation while offline; data is never cached
 * (`src/service-worker/index.ts`). The words say no more than that.
 */
describe('install and offline copy', () => {
	const { pwa } = en.common;

	it('promises no offline use: offline, a page shows only the offline notice', () => {
		const said = [pwa.installBody, pwa.offlineBody].join(' ').toLowerCase();
		expect(said).not.toContain('offline-capable');
		expect(said).not.toContain('read-only browsing');
		expect(said).not.toContain('still works');
		// the page already open stays readable: the words must not say otherwise
		expect(said).not.toContain('nothing can be read');
	});

	it('says what is true: LeadKart needs a connection', () => {
		expect(pwa.offlineBody.toLowerCase()).toContain('connection');
	});
});
