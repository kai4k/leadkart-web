/**
 * "Exactly one <h1> per route" is kept by construction: the only places an `<h1>` may be written are
 * PageHeader (every signed-in page; it writes a `svelte:element`, tested below), AuthCard (the title of every auth screen: sign-in, forgot / reset password, confirm email change, must-change-password), the error pages,
 * EntityName (the company scope tree, whose header is the tenant-context banner: the company's name is the h1 there
 * and the tree draws no PageHeader of its own; only when its layout load says so, `tenantContextTitle`)
 * LegalDocument (the title of a legal page in `(public)`; it writes a `svelte:element`, tested below) and the dev styleguide/stories. Anything else is a second heading waiting to happen. The route walk
 * in `tests/a11y/routes.spec.ts` and `tests/e2e/tenant-context-banner.spec.ts` count the rendered `<h1>`.
 */
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ALLOWED = [
	'src/lib/components/ui/AuthCard.svelte',
	'src/lib/layouts/EntityName.svelte',
	'src/routes/+error.svelte',
	'src/routes/(auth)/+error.svelte',
	'src/routes/(dev)/+error.svelte',
	'src/routes/(public)/+error.svelte'
];
const isDevOrStory = (f: string) => f.includes('styleguide') || f.endsWith('.stories.svelte');

describe('where an <h1> is written', () => {
	const files = globSync('src/**/*.svelte').map((f) => f.replaceAll('\\', '/'));

	it('only in the allowed files', () => {
		const withH1 = files.filter(
			(f) => !isDevOrStory(f) && /^[ \t]*<h1[\s>]/m.test(readFileSync(f, 'utf8'))
		);
		expect(withH1.sort()).toEqual([...ALLOWED].sort());
	});

	it('PageHeader writes it once, as h1 or (nested) h2', () => {
		const src = readFileSync('src/lib/layouts/PageHeader.svelte', 'utf8');
		expect(src.match(/<svelte:element/g)).toHaveLength(1);
		expect(src).toContain("nested ? 'h2' : 'h1'");
	});

	it('LegalDocument writes it once, as h1 or (nested) h2', () => {
		const src = readFileSync('src/lib/features/legal/components/LegalDocument.svelte', 'utf8');
		expect(src.match(/nested \? 'h2' : 'h1'/g)).toHaveLength(1);
	});
});
