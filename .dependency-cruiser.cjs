/**
 * dependency-cruiser — Gateway → Service → ViewModel → Component
 * boundaries enforced at static-analysis time.
 *
 * Maps to CLAUDE.md layering rules + arch tests #1-8, #126-130.
 *
 * Rule severity: every rule below is `error`. dependency-cruiser exit
 * code is non-zero on any violation, which fails CI.
 */
module.exports = {
	forbidden: [
		{
			name: 'no-circular',
			severity: 'error',
			comment:
				'Circular dependencies break tree-shaking + HMR + cause subtle init-order bugs. Refactor to a one-way arrow. Recursive Svelte components (a tree node rendering its own children) are exempt — that pattern self-imports by design.',
			from: { pathNot: '(^|/)(OrgTreeNode|TreeNode|KanbanCard)\\.svelte$' },
			to: { circular: true, pathNot: '(^|/)(OrgTreeNode|TreeNode|KanbanCard)\\.svelte$' }
		},
		{
			name: 'no-orphans',
			severity: 'warn',
			comment:
				'Orphan modules (no incoming + not entry points) are dead code. knip catches these too; warn-only here for redundancy.',
			from: {
				orphan: true,
				pathNot: [
					'(^|/)\\.[^/]+\\.(js|cjs|mjs|ts|json)$',
					'\\.d\\.ts$',
					'(^|/)tsconfig\\.json$',
					'(^|/)(babel|webpack|vite|vitest|playwright|svelte|eslint|stylelint)\\.config\\.[^/]+$',
					'src/app\\.(d\\.ts|html|css)$',
					'src/env\\.ts$',
					'src/(hooks|service-worker)\\.(client|server)\\.ts$',
					'src/service-worker/(index\\.ts|tsconfig\\.json)$',
					'src/routes/.*\\+(page|layout|server|error)\\.(svelte|ts)$',
					'src/lib/api/generated/.*',
					'src/lib/utils/cn\\.ts$',
					'src/lib/api/jwt\\.ts$',
					'src/lib/features/operator/index\\.ts$',
					'tests/.*'
				]
			},
			to: {}
		},
		{
			name: 'not-to-unresolvable',
			severity: 'error',
			comment:
				'Every import must resolve. Exempt: SvelteKit virtual modules ($app/*, $env/*) which only exist at build time.',
			from: {},
			to: { couldNotResolve: true, pathNot: ['^\\$(app|env)/', '(^|/)\\$types$'] }
		},
		{
			name: 'no-deprecated-core',
			severity: 'error',
			from: {},
			to: { dependencyTypes: ['core'], path: '^(punycode|domain|constants|sys|querystring)$' }
		},
		{
			name: 'no-deprecated-npm',
			severity: 'error',
			from: {},
			to: { dependencyTypes: ['deprecated'] }
		},
		{
			name: 'not-to-test',
			severity: 'error',
			comment: 'Source must not import from tests/.',
			from: { pathNot: '^(tests|__tests__|.*\\.test\\.ts|.*\\.spec\\.ts)' },
			to: { path: '^(tests|__tests__)' }
		},
		// ─── CLAUDE.md rule 1: Gateway → Service → ViewModel → Component ──
		{
			name: 'components-no-direct-api-client',
			severity: 'error',
			comment:
				'Components (src/lib/components, src/lib/layouts, src/routes) must not import #lib/api/bff-client directly — route through a feature gateway.',
			from: {
				path: '^src/(lib/(components|layouts)|routes)/'
			},
			to: { path: '^src/lib/api/bff-client\\.ts$' }
		},
		{
			name: 'view-models-pure',
			severity: 'error',
			comment:
				'ViewModel files (*view-models.ts, src/lib/features/**/view-models/**) must be pure — no DOM, no SvelteKit nav/state, no API.',
			from: {
				path: '(^|/)(view-models|viewmodels)[a-z-]*\\.ts$|/view-models/'
			},
			to: {
				// Feature barrels (index.ts) are banned too: they drag in components/queries, so
				// purity could be bypassed through them. Reach pure leaves (src/lib/utils/*) instead.
				path: '^(src/lib/api/|\\$app/|src/lib/features/.*/(api|service|stores|queries)|src/lib/features/.*/index\\.ts$|src/routes/)'
			}
		},
		// ─── CLAUDE.md feature isolation (arch test #8) ──────────
		{
			name: 'no-cross-feature-imports',
			severity: 'error',
			comment:
				'Feature A must not import feature B internals. Shared logic moves to src/lib/ first.',
			from: { path: '^src/lib/features/([^/]+)/' },
			to: {
				path: '^src/lib/features/([^/]+)/',
				pathNot:
					'^src/lib/features/$1/|^src/lib/features/[^/]+/index\\.ts$|^src/lib/features/[^/]+/schemas\\.ts$|^src/lib/features/[^/]+/types\\.ts$'
			}
		},
		// ─── component barrels (first-load task, owner 2026-12-10) ──────
		{
			name: 'no-cross-group-component-barrel',
			severity: 'error',
			comment:
				"A components group never reads another group's barrel (lib/components/<group>/index.ts); it imports the file. A Svelte component module is never tree-shaken, so a barrel loads every component it carries wherever it is read: data and feedback read the form barrel, and every page loaded every field (the date calendar included) through them. The ui barrel is exempt: the root layout reads it on every page, so reading it loads nothing more. A primitive's own folder door (ui/button/index.ts) is not a group barrel.",
			from: { path: '^src/lib/components/([^/]+)/' },
			to: {
				path: '^src/lib/components/[^/]+/index\\.ts$',
				pathNot: '^src/lib/components/($1|ui)/index\\.ts$'
			}
		},
		{
			name: 'no-shell-component-barrel',
			severity: 'error',
			comment:
				"The shell (lib/layouts) loads on every page, so it reads no components group barrel but ui's (see no-cross-group-component-barrel): it imports the file.",
			from: { path: '^src/lib/layouts/' },
			to: {
				path: '^src/lib/components/[^/]+/index\\.ts$',
				pathNot: '^src/lib/components/ui/index\\.ts$'
			}
		},
		// ─── arch test #126-130 ────────────────────────────────
		{
			name: 'ui-primitives-pure',
			severity: 'error',
			comment: 'lib/components/* primitives must be feature-agnostic — no features imports.',
			from: { path: '^src/lib/components/' },
			to: { path: '^src/lib/features/' }
		},
		{
			name: 'api-client-pure',
			severity: 'error',
			comment: 'lib/api/* is a leaf — no features imports.',
			from: { path: '^src/lib/api/' },
			to: { path: '^src/lib/features/' }
		},
		{
			name: 'hooks-pure',
			severity: 'error',
			comment: 'lib/hooks/* is feature-agnostic — no features imports.',
			from: { path: '^src/lib/hooks/' },
			to: { path: '^src/lib/features/' }
		},
		{
			name: 'utils-leaf',
			severity: 'error',
			comment:
				'lib/utils/* is a leaf — no imports from lib/components, lib/features, lib/hooks, lib/layouts.',
			from: { path: '^src/lib/utils/' },
			to: {
				path: '^src/lib/(components|features|hooks|layouts|api|stores)/'
			}
		},
		{
			name: 'icons-pure',
			severity: 'error',
			comment: 'lib/icons/* is a leaf — no app code dependencies.',
			from: { path: '^src/lib/icons/' },
			to: {
				path: '^src/lib/(components|features|hooks|layouts|api|stores|utils)/',
				// cn() is the class-merge leaf (clsx + tailwind-merge), no app deps.
				pathNot: '^src/lib/utils/cn\\.ts$'
			}
		},
		// ─── Layouts cannot reach into features (with auth exception) ──
		{
			name: 'layouts-no-feature-import',
			severity: 'error',
			comment:
				'lib/layouts/* must not import from lib/features/* except the auth (session shell), search (command palette), notifications (the bell and its inbox overlay: NotificationBell.svelte is the one layouts/ file that imports it), preferences (the shell renders and edits them) and operator/scope (the one Exit flow of the context banner) barrels. Notifications is shell chrome of the same class as search: the top bar always shows the bell. No other seam exists, because the only composition root that could hand a feature to the shell, (app)/+layout.svelte, is byte-frozen.',
			from: { path: '^src/lib/layouts/' },
			to: {
				path: '^src/lib/features/',
				// Shell-level features: auth + search + notifications + preferences + operator/scope, barrel only.
				pathNot:
					'^src/lib/features/(auth|search|notifications|preferences|operator/scope)/index\\.ts$'
			}
		}
	],
	options: {
		doNotFollow: { path: 'node_modules' },
		exclude: {
			path: [
				'node_modules',
				'^\\.svelte-kit/',
				'^build/',
				'^coverage/',
				'^playwright-report/',
				'^test-results/',
				'\\.test\\.(ts|js)$',
				'\\.spec\\.(ts|js)$',
				'src/lib/api/generated/'
			]
		},
		tsPreCompilationDeps: true,
		enhancedResolveOptions: {
			exportsFields: ['exports'],
			conditionNames: ['import', 'require', 'node', 'default', 'svelte'],
			mainFields: ['module', 'main', 'svelte', 'types']
		},
		reporterOptions: {
			text: { highlightFocused: true }
		}
	}
};
