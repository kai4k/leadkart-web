import { existsSync, globSync } from 'node:fs';
import { posix } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createModuleGraph, importsOf, type ModuleGraph } from '../../support/module-graph.ts';

/**
 * A feature barrel (`src/lib/features/<name>/index.ts`) is the one door other features may use
 * (`no-cross-feature-imports`), so every importer of one piece of a feature reads all of it. A Svelte component module is
 * never tree-shaken (it registers its events when it loads), so a component in a barrel loads wherever the barrel is
 * read: the Leads page once loaded the Payments app for its credit tray, and Orders and Payments loaded the Leads app
 * for the lead picker. The property (FWR-I2): every component a barrel carries, directly or through a nested barrel,
 * is named by each importer outside the feature; a namespace, side-effect or dynamic import of a barrel that carries a
 * component loads them all and fails. A sub-feature's barrel (`operator/impersonation/index.ts`, which the shell reads
 * for its banner) is a feature barrel too, and an import is read by what it resolves to, whatever its spelling
 * (`#lib/`, relative, a re-export: `tests/support/module-graph.ts`). A component that other features' pages do not
 * render is reached by its own pages through `<feature>/app.ts` (or `leaver.ts`), never the barrel.
 *
 * KEPT is the list of components a barrel carries on purpose although some of its importers do not render them. It only
 * shrinks: an entry that no longer excuses anything fails, and a new one is a reviewed change.
 */
const KEPT: Readonly<Record<string, string>> = {
	// the Payments app records a payment with the order's own dialog; the credit tray's readers take the queries
	'orders:PaymentDialog': 'shared with Payments (the same dialog the order detail uses)',
	// the Team app picks permissions with the roles editor's picker; other readers take the catalogue and queries
	'roles:PermissionPicker': 'shared with Team (member permissions)',
	// the account sections load with `session` everywhere. Measured 2026-12-04 (shared diet): moved to an entry of
	// their own, SessionsList takes TanStack Table out of the shell's chunk into chunks of its own, and the shared
	// total GREW 1.7 kB while Settings grew 3.0 kB; they stay until that split costs less
	'auth:ProfileForm': 'measured: moving them grows the shared chunks (see above)',
	'auth:ChangePasswordForm': 'measured: moving them grows the shared chunks (see above)',
	'auth:ChangeEmailForm': 'measured: moving them grows the shared chunks (see above)',
	'auth:SessionsList': 'measured: moving them grows the shared chunks (see above)',
	// the shell mounts these on every page, so whoever else reads their barrel loads nothing the shell did not
	'preferences:PreferencesSync': 'the shell (root layout)',
	'notifications:Inbox': 'the shell (AppShell)',
	'notifications:InboxPanel': 'the shell (NotificationBell)',
	'search:CommandPalette': 'the shell (top bar)',
	'operator:EnterScopeDialog': 'the shell (operator scope entry)',
	// FOLLOW-UP (found by this test, FWR-I2): the settings sections and the companies scope each render one of these
	// but load all of them; each wants an entry of its own like `<feature>/app.ts`
	'audit:ActivityFeed': 'follow-up: per-section entries',
	'audit:ActivityFilters': 'follow-up: per-section entries',
	'audit:ActivityTimeline': 'follow-up: per-section entries'
};

type Files = Readonly<Record<string, string>>;

/**
 * The components a module exports, by exported name, following re-exports through nested modules (a namespace
 * re-export of a module that carries components counts by its name).
 */
export function componentsOf(
	graph: ModuleGraph,
	file: string,
	memo = new Map<string, Set<string>>()
): Set<string> {
	const done = memo.get(file);
	if (done) return done;
	const found = new Set<string>();
	memo.set(file, found); // a cycle reads what is found so far
	for (const { kind, typeOnly, target, bindings } of graph.edges(file)) {
		if (kind !== 'export' || typeOnly || target === undefined) continue;
		if (target.endsWith('.svelte')) {
			for (const b of bindings) if (b.imported === 'default') found.add(b.local);
			continue;
		}
		const nested = componentsOf(graph, target, memo);
		for (const b of bindings) {
			if (b.imported !== '*') {
				if (nested.has(b.imported)) found.add(b.local);
			} else if (b.local === '*') nested.forEach((c) => found.add(c));
			else if (nested.size > 0) found.add(b.local);
		}
	}
	return found;
}

const BARREL = /^src\/lib\/features\/(.+)\/index\.ts$/;

/**
 * Each feature barrel `file` loads, top-level or nested (`operator/impersonation`), by any spelling (`#lib/`, relative,
 * a re-export, a side-effect or dynamic import), with the names it takes (`*` for a namespace or dynamic import).
 */
export function barrelImports(
	graph: ModuleGraph,
	file: string
): { feature: string; names: string[] }[] {
	return graph.edges(file).flatMap(({ typeOnly, target, bindings }) => {
		const feature = typeOnly || target === undefined ? undefined : BARREL.exec(target)?.[1];
		return feature ? [{ feature, names: bindings.map((b) => b.imported) }] : [];
	});
}

/**
 * `file: feature barrel loads Component` for every importer outside the feature that loads a component it does not
 * name (all of them for a namespace import), and the `feature:Component` keys of `kept` each excuse.
 */
export function unrendered(
	graph: ModuleGraph,
	readers: readonly string[],
	kept: Readonly<Record<string, string>> = {}
): { problems: string[]; used: Set<string> } {
	const problems: string[] = [];
	const used = new Set<string>();
	const memo = new Map<string, Set<string>>();
	const carriedBy = (feature: string) =>
		componentsOf(graph, `src/lib/features/${feature}/index.ts`, memo);
	for (const file of readers) {
		for (const { feature, names } of barrelImports(graph, file)) {
			if (file.startsWith(`src/lib/features/${feature}/`)) continue;
			for (const component of carriedBy(feature)) {
				if (names.includes(component)) continue;
				const key = `${feature}:${component}`;
				if (key in kept) used.add(key);
				else problems.push(`${file}: ${feature} barrel loads ${component}`);
			}
		}
	}
	return { problems, used };
}

describe('a feature barrel loads no component its importer does not render', () => {
	const B = 'src/lib/features/payments/index.ts';
	const tray =
		"export { default as CustomerAccountTray } from './components/CustomerAccountTray.svelte';\n";
	const app = "export { default as PaymentsApp } from './components/PaymentsApp.svelte';\n";
	const leadsPage = "import { CustomerAccountTray } from '#lib/features/payments/index.ts';";
	/** A fixture graph: `files`, plus an empty component for each `.svelte` file they import or re-export. */
	const graphOf = (files: Files) => {
		const stubs: Record<string, string> = {};
		for (const [f, source] of Object.entries(files))
			for (const { spec } of importsOf(source, f))
				if (spec.endsWith('.svelte')) stubs[posix.join(posix.dirname(f), spec)] = '';
		return createModuleGraph({ ...stubs, ...files });
	};
	const run = (files: Files, sources: Files) =>
		unrendered(graphOf({ ...files, ...sources }), Object.keys(sources));
	const problemsOf = (barrel: Files, sources: Files) => run(barrel, sources).problems;

	it('finds every component a barrel carries, an app or not', () => {
		expect([...componentsOf(graphOf({ [B]: app + tray }), B)].sort()).toEqual([
			'CustomerAccountTray',
			'PaymentsApp'
		]);
		const api = {
			[B]: "export { listPayments } from './api';",
			'src/lib/features/payments/api.ts': ''
		};
		expect([...componentsOf(graphOf(api), B)]).toEqual([]);
	});

	it('flags a page that reads a barrel for a piece while the barrel carries an app', () => {
		expect(problemsOf({ [B]: app + tray }, { 'leads/page.ts': leadsPage })).toEqual([
			'leads/page.ts: payments barrel loads PaymentsApp'
		]);
		expect(problemsOf({ [B]: tray }, { 'leads/page.ts': leadsPage })).toEqual([]);
	});

	it('flags a side-effect or dynamic import of the barrel, and a module re-exporting from it', () => {
		expect(
			problemsOf(
				{ [B]: tray },
				{
					'a.ts': "import '#lib/features/payments/index.ts';",
					'b.ts': "const lazy = () => import('#lib/features/payments/index.ts');",
					'c.ts': "export { listPayments } from '#lib/features/payments/index.ts';"
				}
			)
		).toEqual([
			'a.ts: payments barrel loads CustomerAccountTray',
			'b.ts: payments barrel loads CustomerAccountTray',
			'c.ts: payments barrel loads CustomerAccountTray'
		]);
	});

	// FWR-I2: the components SPLIT moved out for the same reason were not caught; each is now
	it('flags any component put back, not only an *App (a handover panel)', () => {
		const barrel =
			"export { default as HandoverLeadsPanel } from './components/HandoverLeadsPanel.svelte';";
		const L = 'src/lib/features/leads/index.ts';
		expect(
			problemsOf(
				{ [L]: `${barrel}\nexport { createLeadPicker } from './lead-picker.svelte.ts';` },
				{ 'orders/x.ts': "import { createLeadPicker } from '#lib/features/leads/index.ts';" }
			)
		).toEqual(['orders/x.ts: leads barrel loads HandoverLeadsPanel']);
	});

	it('follows a component through a nested barrel, named or star re-export', () => {
		const U = 'src/lib/features/users/index.ts';
		const nested = {
			'src/lib/features/users/handover/index.ts':
				"export { default as HandoverTray } from './HandoverTray.svelte';\nexport const x = 1;",
			'src/lib/features/users/panels.ts':
				"export { default as TransferReportsDialog } from './components/TransferReportsDialog.svelte';"
		};
		const reader = {
			'team/page.ts': "import { usersList } from '#lib/features/users/index.ts';"
		};
		expect(
			problemsOf({ ...nested, [U]: "export { HandoverTray, x } from './handover';" }, reader)
		).toEqual(['team/page.ts: users barrel loads HandoverTray']);
		expect(problemsOf({ ...nested, [U]: "export * from './panels';" }, reader)).toEqual([
			'team/page.ts: users barrel loads TransferReportsDialog'
		]);
	});

	// I2 (shared diet review): the shell reads the impersonation barrel for its banner on every page
	it('flags a nested feature barrel (operator/impersonation) by any spelling', () => {
		const I = 'src/lib/features/operator/impersonation/index.ts';
		const barrel = {
			[I]: "export { default as ImpersonationBanner } from './components/ImpersonationBanner.svelte';\nexport { default as ImpersonateModal } from './components/ImpersonateModal.svelte';"
		};
		expect(
			problemsOf(barrel, {
				'src/lib/layouts/Shell.ts':
					"import { ImpersonationBanner } from '#lib/features/operator/impersonation/index.ts';",
				'src/lib/features/operator/tenants/components/CompanyDetail.ts':
					"import { impersonation } from '../../impersonation';",
				'src/lib/features/operator/impersonation/components/X.ts':
					"import { ImpersonationBanner } from '../index.ts';"
			})
		).toEqual([
			'src/lib/layouts/Shell.ts: operator/impersonation barrel loads ImpersonateModal',
			'src/lib/features/operator/tenants/components/CompanyDetail.ts: operator/impersonation barrel loads ImpersonationBanner',
			'src/lib/features/operator/tenants/components/CompanyDetail.ts: operator/impersonation barrel loads ImpersonateModal'
		]);
	});

	it('flags a namespace import of a barrel that carries a component', () => {
		expect(
			problemsOf(
				{ [B]: tray },
				{ 'leads/page.ts': "import * as payments from '#lib/features/payments/index.ts';" }
			)
		).toEqual(['leads/page.ts: payments barrel loads CustomerAccountTray']);
	});

	it('passes the page that renders the component, a type import, and the feature itself', () => {
		expect(
			problemsOf(
				{ [B]: app + tray },
				{
					'payments/page.ts':
						"import { PaymentsApp, CustomerAccountTray } from '#lib/features/payments/index.ts';",
					'orders/x.ts': "import type { X } from '#lib/features/payments/index.ts';",
					'src/lib/features/payments/y.ts':
						"import { CustomerAccountTray } from '#lib/features/payments/index.ts';"
				}
			)
		).toEqual([]);
	});

	it('reads multi-line, aliased and Svelte imports, leaving type specifiers out', () => {
		const graph = createModuleGraph({
			'src/lib/features/leads/index.ts': '',
			'x.ts':
				"import {\n\tcreateLeadPicker as pick,\n\ttype LeadDto\n} from '#lib/features/leads/index.ts';",
			'y.svelte':
				'<script lang="ts">\n\timport { LeadRow } from \'#lib/features/leads/index.ts\';\n</script>\n<LeadRow />'
		});
		expect(barrelImports(graph, 'x.ts')).toEqual([
			{ feature: 'leads', names: ['createLeadPicker'] }
		]);
		expect(barrelImports(graph, 'y.svelte')).toEqual([{ feature: 'leads', names: ['LeadRow'] }]);
	});

	it('holds for every importer in src, and every kept entry still excuses something', () => {
		const norm = (f: string) => f.replaceAll('\\', '/');
		const readers = globSync('src/**/*.{ts,svelte}')
			.map(norm)
			.filter((f) => !/\.(test|spec)\.ts$/.test(f) && !f.startsWith('src/lib/api/generated/'));
		expect(globSync('src/lib/features/*/index.ts').length).toBeGreaterThan(10);
		expect(existsSync('src/lib/features/users/app.ts')).toBe(true);
		const { problems, used } = unrendered(createModuleGraph(), readers, KEPT);
		expect(problems).toEqual([]);
		expect(Object.keys(KEPT).filter((k) => !used.has(k))).toEqual([]);
	});
});
