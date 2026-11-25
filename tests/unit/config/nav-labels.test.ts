/**
 * The route list the palette and the operator scope tabs read (`visibleNav`), and every label it shows
 * has a locale key (English only for now). The dock reads the app catalogue instead (`apps.test.ts`).
 */
import { describe, expect, it } from 'vitest';
import en from '../../../src/lib/i18n/locales/en.json';
import { NAV_ROUTES, visibleNav } from '#lib/config/nav.ts';
import { OPERATOR_PLATFORM_ADMIN } from '../../support/go-personas.ts';

type Dict = { nav?: { items?: Record<string, string>; sections?: Record<string, string> } };
const items = (d: Dict) => d.nav?.items ?? {};
const sections = (d: Dict) => d.nav?.sections ?? {};

describe('visibleNav', () => {
	it('in a tenant context the own-tenant entries are gone', () => {
		const keys = visibleNav(OPERATOR_PLATFORM_ADMIN, true).flatMap((s) =>
			s.items.map((i) => i.key)
		);
		expect(keys).not.toContain('team');
		expect(keys).not.toContain('tenantSettings');
		expect(keys).not.toContain('permissionRequests');
	});
});

describe('nav labels are localised', () => {
	// every entry, hidden ones too: a breadcrumb names them
	const shown = Object.entries(NAV_ROUTES);

	it.each(shown.map(([key]) => [key]))(
		'item %s has an English label key (English only for now)',
		(key) => {
			expect(items(en)[key], `en nav.items.${key}`).toBeTruthy();
		}
	);

	it('the English labels are the labels nav.ts already shows', () => {
		for (const [key, r] of shown) expect(items(en)[key]).toBe(r.label);
	});

	it('every titled section has both labels', () => {
		for (const id of ['operator', 'tenantContext', 'administration', 'crm', 'account']) {
			expect(sections(en)[id], `en nav.sections.${id}`).toBeTruthy();
		}
	});
});
