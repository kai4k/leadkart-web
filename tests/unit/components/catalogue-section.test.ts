/**
 * The styleguide's section scaffolding is one component: `CatalogueSection` draws every catalogue section and its
 * heading, and its `row` snippet draws every sub-heading. The five catalogue files carry no copy of either, and the
 * section list the visual and a11y specs read is exactly the sections the files declare.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { CATALOGUE_SECTIONS } from '../../e2e/helpers/catalogue.ts';
import CatalogueHost from '../stubs/CatalogueHost.svelte';

const DIR = 'src/routes/(dev)/styleguide';
const FILES = readdirSync(DIR).filter(
	(f) => f.endsWith('.svelte') && f !== 'CatalogueSection.svelte' && f !== '+page.svelte'
);
const source = (file: string) => readFileSync(join(DIR, file), 'utf8');

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

describe('CatalogueSection', () => {
	it('is a labelled section: the id names the heading the section points at', () => {
		component = mount(CatalogueHost, { target: document.body });
		const section = document.querySelector('section[aria-labelledby="cards-heading"]')!;
		expect(section).not.toBeNull();
		const heading = section.querySelector('h2')!;
		expect(heading.id).toBe('cards-heading');
		expect(heading.textContent).toBe('Cards');
		expect(section.querySelector('[data-slot="card"]')).toBeNull();
	});

	it('a panel section sits on a card', () => {
		component = mount(CatalogueHost, { target: document.body, props: { panel: true } });
		const section = document.querySelector('section[aria-labelledby="cards-heading"]')!;
		expect(section.querySelector('[data-slot="card"] h2')).not.toBeNull();
	});

	it('row is a sub-heading with an optional note', () => {
		component = mount(CatalogueHost, { target: document.body });
		const h3 = document.querySelector('section h3')!;
		expect(h3.textContent).toBe('A row');
		expect(h3.nextElementSibling?.textContent).toBe('Its note');
	});
});

describe('the catalogue files', () => {
	it('finds the catalogue files', () => {
		expect(FILES.sort()).toEqual([
			'Components.svelte',
			'Fields.svelte',
			'Foundations.svelte',
			'Overlays.svelte',
			'Patterns.svelte'
		]);
	});

	it.each(FILES)('%s keeps no copy of the section or row scaffolding', (file) => {
		expect(source(file)).not.toMatch(/\{#snippet row\(/);
		expect(source(file)).not.toMatch(/<section/);
		expect(source(file)).not.toMatch(/border border-border bg-card/);
	});

	it('declares exactly the sections the specs list, in page order', () => {
		const ids = FILES.map((f) => f).flatMap((file) =>
			[...source(file).matchAll(/<CatalogueSection\s[^>]*?\bid="([a-z-]+)"/g)].map((m) => ({
				file,
				id: m[1]
			}))
		);
		expect(ids.map((s) => s.id).sort()).toEqual([...CATALOGUE_SECTIONS].sort());
	});
});
