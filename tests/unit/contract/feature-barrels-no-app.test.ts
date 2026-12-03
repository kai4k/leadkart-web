import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * A feature barrel (`src/lib/features/<name>/index.ts`) is the one door other features may use
 * (`no-cross-feature-imports`), so every app that needs one piece of a feature reads it. A Svelte component module is
 * never tree-shaken (it registers its events when it loads), so an app component in a barrel loads wherever the barrel
 * is read: the Leads page once loaded the Payments app for its credit tray, and Orders and Payments loaded the Leads
 * app for the lead picker. The rule: whoever imports a barrel that carries an app imports that app. An app other
 * features' barrels must not carry is reached by its own pages through `<feature>/app.ts`.
 */

/** The `*App` components a barrel re-exports. */
export function appsOf(barrel: string): string[] {
	return [
		...barrel.matchAll(/export\s*\{\s*default\s+as\s+(\w+App)\s*\}\s*from\s*'[^']+\.svelte'/g)
	].map((m) => m[1]!);
}

/** Each top-level feature barrel `source` imports, with the names it takes (`*` for a namespace import). */
export function barrelImports(source: string): { feature: string; names: string[] }[] {
	const found: { feature: string; names: string[] }[] = [];
	const re =
		/import\s+(type\s+)?(\*\s+as\s+\w+|\{([^}]*)\})\s+from\s+'#lib\/features\/([a-z-]+)\/index\.ts'/g;
	for (const m of source.matchAll(re)) {
		if (m[1]) continue; // a type import loads nothing
		const names =
			m[3] === undefined
				? ['*']
				: m[3].split(',').map(
						(n) =>
							n
								.trim()
								.replace(/^type\s+/, '')
								.split(/\s+as\s+/)[0]!
					);
		found.push({ feature: m[4]!, names: names.filter(Boolean) });
	}
	return found;
}

/** `file: feature barrel loads App` for every importer outside the feature that loads an app it does not use. */
export function unusedApps(
	barrels: Record<string, string>,
	sources: Record<string, string>
): string[] {
	const problems: string[] = [];
	for (const [file, source] of Object.entries(sources)) {
		for (const { feature, names } of barrelImports(source)) {
			if (file.startsWith(`src/lib/features/${feature}/`) || names.includes('*')) continue;
			for (const app of appsOf(barrels[feature] ?? ''))
				if (!names.includes(app)) problems.push(`${file}: ${feature} barrel loads ${app}`);
		}
	}
	return problems;
}

describe('a feature barrel loads no app its importer does not render', () => {
	const tray =
		"export { default as CustomerAccountTray } from './components/CustomerAccountTray.svelte';\n";
	const app = "export { default as PaymentsApp } from './components/PaymentsApp.svelte';\n";

	it('finds the app a barrel carries, and nothing else', () => {
		expect(appsOf(app + tray)).toEqual(['PaymentsApp']);
		expect(appsOf(tray)).toEqual([]);
	});

	it('flags a page that reads a barrel for a piece while the barrel carries the app', () => {
		const leadsPage = "import { CustomerAccountTray } from '#lib/features/payments/index.ts';";
		expect(unusedApps({ payments: app + tray }, { 'leads/+page.svelte': leadsPage })).toEqual([
			'leads/+page.svelte: payments barrel loads PaymentsApp'
		]);
		expect(unusedApps({ payments: tray }, { 'leads/+page.svelte': leadsPage })).toEqual([]);
	});

	it('passes the page that renders the app, a type import, and the feature itself', () => {
		const barrels = { payments: app + tray };
		expect(
			unusedApps(barrels, {
				'payments/+page.svelte': "import { PaymentsApp } from '#lib/features/payments/index.ts';",
				'orders/x.svelte': "import type { X } from '#lib/features/payments/index.ts';",
				'src/lib/features/payments/y.svelte':
					"import { CustomerAccountTray } from '#lib/features/payments/index.ts';"
			})
		).toEqual([]);
	});

	it('reads multi-line and aliased named imports', () => {
		const source =
			"import {\n\tcreateLeadPicker as pick,\n\ttype LeadDto\n} from '#lib/features/leads/index.ts';";
		expect(barrelImports(source)).toEqual([
			{ feature: 'leads', names: ['createLeadPicker', 'LeadDto'] }
		]);
	});

	it('holds for every importer in src', () => {
		const read = (f: string) => readFileSync(f, 'utf8');
		const norm = (f: string) => f.replaceAll('\\', '/');
		const barrels = Object.fromEntries(
			globSync('src/lib/features/*/index.ts').map((f) => [norm(f).split('/')[3]!, read(f)])
		);
		expect(Object.keys(barrels).length).toBeGreaterThan(10);
		const sources = Object.fromEntries(
			globSync('src/**/*.{ts,svelte}')
				.map(norm)
				.filter((f) => !/\.(test|spec)\.ts$/.test(f) && !f.startsWith('src/lib/api/generated/'))
				.map((f) => [f, read(f)])
		);
		expect(unusedApps(barrels, sources)).toEqual([]);
	});
});
