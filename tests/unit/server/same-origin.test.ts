/** What `Sec-Fetch-Site` says about a request: the one rule of every BFF route that only answers the app itself. */
import { describe, expect, it } from 'vitest';
import { sameOriginSite } from '../../../src/lib/server/same-origin.ts';

const from = (site: string) => new Headers({ 'sec-fetch-site': site });

describe('sameOriginSite', () => {
	it('knows nothing when the browser sends no header', () => {
		expect(sameOriginSite(new Headers())).toBeUndefined();
	});

	it.each(['cross-site', 'same-site', ''])('refuses "%s"', (site) => {
		expect(sameOriginSite(from(site))).toBe(false);
		expect(sameOriginSite(from(site), { typed: true })).toBe(false);
	});

	it('allows the app itself, and a typed or bookmarked address only when asked', () => {
		expect(sameOriginSite(from('same-origin'))).toBe(true);
		expect(sameOriginSite(from('none'))).toBe(false);
		expect(sameOriginSite(from('none'), { typed: true })).toBe(true);
	});
});
