import { existsSync, globSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A feature barrel (`src/lib/features/<name>/index.ts`) is the one door other features may use
 * (`no-cross-feature-imports`), so every importer of one piece of a feature reads all of it. A Svelte component module is
 * never tree-shaken (it registers its events when it loads), so a component in a barrel loads wherever the barrel is
 * read: the Leads page once loaded the Payments app for its credit tray, and Orders and Payments loaded the Leads app
 * for the lead picker. The property (FWR-I2): every component a barrel carries, directly or through a nested barrel,
 * is named by each importer outside the feature; a namespace import of a barrel that carries a component loads them
 * all and fails. A component that other features' pages do not render is reached by its own pages through
 * `<feature>/app.ts` (or `leaver.ts`), never the barrel.
 *
 * KEPT is the list of components a barrel carries on purpose although some of its importers do not render them. It only
 * shrinks: an entry that no longer excuses anything fails, and a new one is a reviewed change.
 */
const KEPT: Readonly<Record<string, string>> = {
	// the Payments app records a payment with the order's own dialog; the credit tray's readers take the queries
	'orders:PaymentDialog': 'shared with Payments (the same dialog the order detail uses)',
	// the Team app picks permissions with the roles editor's picker; other readers take the catalogue and queries
	'roles:PermissionPicker': 'shared with Team (member permissions)',
	// the auth barrel's forms load with `session` everywhere: moving them touches the hash-pinned (auth) pages (SPLIT
	// concern 2), a reviewed change of its own
	'auth:ProfileForm': 'hash-pinned (auth) pages',
	'auth:ChangePasswordForm': 'hash-pinned (auth) pages',
	'auth:ChangeEmailForm': 'hash-pinned (auth) pages',
	'auth:SessionsList': 'hash-pinned (auth) pages',
	'auth:ConfirmEmailChangeView': 'hash-pinned (auth) pages',
	'auth:ForgotPasswordForm': 'hash-pinned (auth) pages',
	'auth:ResetPasswordForm': 'hash-pinned (auth) pages',
	'auth:SigninForm': 'hash-pinned (auth) pages',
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
	'audit:ActivityTimeline': 'follow-up: per-section entries',
	'tenant:TenantContactForm': 'follow-up: per-section entries',
	'tenant:TenantDisplayPreferencesForm': 'follow-up: per-section entries',
	'tenant:TenantProfileForm': 'follow-up: per-section entries',
	'tenant:TenantSecurityForm': 'follow-up: per-section entries',
	'tenant:TenantStatutoryForm': 'follow-up: per-section entries'
};

type Files = Readonly<Record<string, string>>;

/** The module a relative specifier names, among `files` (`./x`, `./x.ts`, `./x/index.ts`, `./x.svelte.ts`). */
function resolveIn(files: Files, from: string, spec: string): string | undefined {
	const base = posix.join(posix.dirname(from), spec);
	return [base, `${base}.ts`, `${base}/index.ts`, `${base}.svelte.ts`].find((f) => f in files);
}

/** The components a module exports, by exported name, following re-exports through nested modules. */
export function componentsOf(files: Files, file: string, seen = new Set<string>()): Set<string> {
	const found = new Set<string>();
	const source = files[file];
	if (source === undefined || seen.has(file)) return found;
	seen.add(file);
	for (const m of source.matchAll(/export\s+(type\s+)?(\*|\{([^}]*)\})\s*from\s*'([^']+)'/g)) {
		if (m[1] || !m[4]!.startsWith('.')) continue;
		const spec = m[4]!;
		if (spec.endsWith('.svelte')) {
			for (const part of (m[3] ?? '').split(',')) {
				const [name, alias] = part.trim().split(/\s+as\s+/);
				if (name === 'default' && alias) found.add(alias);
			}
			continue;
		}
		const target = resolveIn(files, file, spec);
		if (target === undefined) continue;
		const nested = componentsOf(files, target, seen);
		if (m[2] === '*') nested.forEach((c) => found.add(c));
		for (const part of (m[3] ?? '').split(',')) {
			const [name, alias] = part
				.trim()
				.replace(/^type\s+/, '')
				.split(/\s+as\s+/);
			if (name && nested.has(name)) found.add(alias ?? name);
		}
	}
	return found;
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

/**
 * `file: feature barrel loads Component` for every importer outside the feature that loads a component it does not
 * name (all of them for a namespace import), and the `feature:Component` keys of `kept` each excuse.
 */
export function unrendered(
	files: Files,
	sources: Files,
	kept: Readonly<Record<string, string>> = {}
): { problems: string[]; used: Set<string> } {
	const problems: string[] = [];
	const used = new Set<string>();
	const carried = new Map<string, Set<string>>();
	const carriedBy = (feature: string) => {
		if (!carried.has(feature))
			carried.set(feature, componentsOf(files, `src/lib/features/${feature}/index.ts`));
		return carried.get(feature)!;
	};
	for (const [file, source] of Object.entries(sources)) {
		for (const { feature, names } of barrelImports(source)) {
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
	const problemsOf = (barrel: Files, sources: Files) => unrendered(barrel, sources).problems;

	it('finds every component a barrel carries, an app or not', () => {
		expect([...componentsOf({ [B]: app + tray }, B)].sort()).toEqual([
			'CustomerAccountTray',
			'PaymentsApp'
		]);
		expect([...componentsOf({ [B]: "export { listPayments } from './api';" }, B)]).toEqual([]);
	});

	it('flags a page that reads a barrel for a piece while the barrel carries an app', () => {
		expect(problemsOf({ [B]: app + tray }, { 'leads/+page.svelte': leadsPage })).toEqual([
			'leads/+page.svelte: payments barrel loads PaymentsApp'
		]);
		expect(problemsOf({ [B]: tray }, { 'leads/+page.svelte': leadsPage })).toEqual([]);
	});

	// FWR-I2: the components SPLIT moved out for the same reason were not caught; each is now
	it('flags any component put back, not only an *App (a handover panel)', () => {
		const barrel =
			"export { default as HandoverLeadsPanel } from './components/HandoverLeadsPanel.svelte';";
		const L = 'src/lib/features/leads/index.ts';
		expect(
			unrendered(
				{ [L]: `${barrel  }\nexport { createLeadPicker } from './lead-picker.svelte.ts';` },
				{ 'orders/x.svelte': "import { createLeadPicker } from '#lib/features/leads/index.ts';" }
			).problems
		).toEqual(['orders/x.svelte: leads barrel loads HandoverLeadsPanel']);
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
			'team/+page.svelte': "import { usersList } from '#lib/features/users/index.ts';"
		};
		expect(
			unrendered({ ...nested, [U]: "export { HandoverTray, x } from './handover';" }, reader)
				.problems
		).toEqual(['team/+page.svelte: users barrel loads HandoverTray']);
		expect(unrendered({ ...nested, [U]: "export * from './panels';" }, reader).problems).toEqual([
			'team/+page.svelte: users barrel loads TransferReportsDialog'
		]);
	});

	it('flags a namespace import of a barrel that carries a component', () => {
		expect(
			problemsOf(
				{ [B]: tray },
				{ 'leads/+page.svelte': "import * as payments from '#lib/features/payments/index.ts';" }
			)
		).toEqual(['leads/+page.svelte: payments barrel loads CustomerAccountTray']);
	});

	it('passes the page that renders the component, a type import, and the feature itself', () => {
		expect(
			problemsOf(
				{ [B]: app + tray },
				{
					'payments/+page.svelte':
						"import { PaymentsApp, CustomerAccountTray } from '#lib/features/payments/index.ts';",
					'orders/x.svelte': "import type { X } from '#lib/features/payments/index.ts';",
					'src/lib/features/payments/y.svelte':
						"import { CustomerAccountTray } from '#lib/features/payments/index.ts';"
				}
			)
		).toEqual([]);
	});

	it('reads multi-line and aliased named imports', () => {
		const source =
			"import {\n\tcreateLeadPicker as pick,\n\ttype LeadDto\n} from '#lib/features/leads/index.ts';";
		expect(barrelImports(source)).toEqual([
			{ feature: 'leads', names: ['createLeadPicker', 'LeadDto'] }
		]);
	});

	it('holds for every importer in src, and every kept entry still excuses something', () => {
		const norm = (f: string) => f.replaceAll('\\', '/');
		const files = Object.fromEntries(
			globSync('src/**/*.{ts,svelte}')
				.map(norm)
				.filter((f) => !/\.(test|spec)\.ts$/.test(f) && !f.startsWith('src/lib/api/generated/'))
				.map((f) => [f, readFileSync(f, 'utf8')])
		);
		expect(globSync('src/lib/features/*/index.ts').length).toBeGreaterThan(10);
		expect(existsSync('src/lib/features/users/app.ts')).toBe(true);
		const { problems, used } = unrendered(files, files, KEPT);
		expect(problems).toEqual([]);
		expect(Object.keys(KEPT).filter((k) => !used.has(k))).toEqual([]);
	});
});
