/**
 * The legal pages: typed documents (no markdown, no {@html}) rendered by LegalDocument, and the one link row
 * (LegalLinks) the sign-in shell and the app footer share.
 */
import { flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LEGAL_DOCUMENTS, LegalDocument } from '#lib/features/legal/index.ts';
import LegalLinks from '#lib/layouts/LegalLinks.svelte';
import en from '../../../../src/lib/i18n/locales/en.json';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const render = (c: unknown, props: Record<string, unknown> = {}) => {
	component = mount(c as Component<Record<string, unknown>>, { target, props });
	flushSync();
};

beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

describe('LegalDocument', () => {
	it('LegalDocument renders headings as h2 and the title as h1', () => {
		const terms = LEGAL_DOCUMENTS.terms;
		render(LegalDocument, { document: terms });
		const h1 = [...target.querySelectorAll('h1')].map((h) => h.textContent?.trim());
		expect(h1).toEqual([terms.title]);
		const h2 = [...target.querySelectorAll('h2')].map((h) => h.textContent?.trim());
		expect(h2).toEqual(terms.sections.map((s) => s.heading));
		expect(target.querySelector('time')?.getAttribute('datetime')).toBe(terms.updatedOn);
	});

	it('is a tab stop only while it scrolls: a sheet at its natural height (short, phone) adds none (review M10)', () => {
		const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
		render(LegalDocument, { document: LEGAL_DOCUMENTS.terms });
		const article = target.querySelector('article')!;
		// jsdom lays nothing out: the sheet fits (scrollHeight = clientHeight = 0)
		expect(article.hasAttribute('tabindex')).toBe(false);
		unmount(component!);
		component = undefined;
		Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
			configurable: true,
			get: () => 500
		});
		try {
			render(LegalDocument, { document: LEGAL_DOCUMENTS.terms });
			expect(target.querySelector('article')!.getAttribute('tabindex')).toBe('0');
		} finally {
			if (height) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', height);
			else delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight;
		}
	});

	it('nested (the catalogue), the title is an h2 and the sections h3', () => {
		render(LegalDocument, { document: LEGAL_DOCUMENTS.grievance, nested: true });
		expect(target.querySelectorAll('h1')).toHaveLength(0);
		expect(target.querySelector('h2')?.textContent?.trim()).toBe(LEGAL_DOCUMENTS.grievance.title);
		expect(target.querySelectorAll('h3').length).toBe(LEGAL_DOCUMENTS.grievance.sections.length);
	});
});

describe('LegalLinks', () => {
	it('LegalLinks lists the three pages', () => {
		render(LegalLinks);
		const links = [...target.querySelectorAll('a')].map((a) => [
			a.textContent?.trim(),
			// the route, whatever the base path (the unit stub of resolve is the identity)
			a.getAttribute('href')?.replace(/^\//, '')
		]);
		expect(links).toEqual([
			[en.legal.links.privacy, 'privacy'],
			[en.legal.links.terms, 'terms'],
			[en.legal.links.grievance, 'grievance']
		]);
		expect(target.querySelector('nav')?.getAttribute('aria-label')).toBe(en.legal.links.label);
	});
});

describe('the documents', () => {
	const headings = (key: keyof typeof LEGAL_DOCUMENTS) =>
		LEGAL_DOCUMENTS[key].sections.map((s) => s.heading);

	it('privacy carries its sections, in order', () => {
		expect(headings('privacy')).toEqual([
			'Who we are',
			'What we collect',
			'Why we use it',
			'Leads LeadKart sells',
			'Who we share it with',
			'Where it is stored',
			'How long we keep it',
			'Your rights',
			'Security',
			'Grievance officer',
			'Changes'
		]);
		const text = JSON.stringify(LEGAL_DOCUMENTS.privacy);
		expect(text).toContain('India');
		expect(text).toContain('72 months');
		expect(text).toContain('180 days');
	});

	it('terms carry the consent wording for resold leads verbatim (D9) and final purchases (D2)', () => {
		expect(headings('terms')).toEqual([
			'The service',
			'Accounts and access',
			'Your data',
			'Buying leads',
			'Acceptable use',
			'Fees',
			'Liability',
			'Ending the service',
			'Governing law',
			'Contact'
		]);
		const buying = LEGAL_DOCUMENTS.terms.sections.find((s) => s.heading === 'Buying leads');
		expect(buying?.paragraphs).toContain(
			'LeadKart verifies every lead it sells on a call. On that call the contact is asked whether LeadKart may share their name, phone and business details with pharmaceutical companies looking for partners, and the answer, who asked and when are recorded. LeadKart sells only contacts who said yes. A company that buys a lead may contact that person only about its pharmaceutical products and partnership, must stop when the person asks, and must not resell or publish the contact.'
		);
		expect(JSON.stringify(buying)).toMatch(/purchases? (is|are) final/i);
	});

	it('grievance names the officer and answers within 30 days', () => {
		const text = JSON.stringify(LEGAL_DOCUMENTS.grievance);
		for (const field of ['Name', 'Designation', 'Email', 'Phone', 'Address']) {
			expect(text).toContain(field);
		}
		expect(text).toContain('within 30 days');
	});

	it('every date is a calendar date', () => {
		for (const doc of Object.values(LEGAL_DOCUMENTS)) {
			expect(doc.updatedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		}
	});
});
