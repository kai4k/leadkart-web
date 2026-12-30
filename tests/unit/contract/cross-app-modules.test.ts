import { globSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createModuleGraph, type ModuleGraph } from '../../support/module-graph.ts';

/**
 * A bundler places a whole module in one chunk, and a module two apps reach lands in the chunks every app shares
 * (`scripts/size/areas.mjs`, `shared`). So when one app's page reads a piece of another app's feature, it reads it from a
 * module that holds only that piece: the rest of the feature's module stays in its own app. Each entry: the files that
 * render or read the piece in the other app, the modules they must not load (by any import, through any chain of
 * modules: a type-only import loads nothing), and why. An entry that no longer names a file fails (the list only
 * shrinks or is re-reviewed).
 */
const CROSS_APP: ReadonlyArray<{
	readers: string;
	forbidden: RegExp;
	why: string;
}> = [
	{
		readers: 'src/lib/features/home/**/*.{ts,svelte}',
		forbidden: /^src\/lib\/features\/purchase\//,
		why: 'Home reads the purchase summary with the generated contract (home/schemas.ts): the Purchase feature is the Purchase app'
	},
	{
		readers:
			'src/lib/features/payments/components/{CustomerAccountTray,CustomerAccountSheet}.svelte',
		forbidden: /^src\/lib\/features\/payments\/schemas\.ts$/,
		why: 'the Leads page renders the credit tray and opens its sheet: payments/schemas.ts carries every cheque and receivable schema'
	},
	{
		readers: 'src/lib/features/email-change-requests/staff-email-change-exports.ts',
		forbidden:
			/^src\/lib\/features\/email-change-requests\/(api\.ts|queries\.ts|index\.ts|components\/(CompanyEmailChange|EmailChangeDetail)\.svelte)$/,
		why: "LeadKart staff's queue (People app) decides through staff's own routes: the company reads and decisions are the Approvals app's"
	},
	{
		readers: 'src/lib/features/operator/people/**/*.{ts,svelte}',
		forbidden:
			/^src\/lib\/features\/email-change-requests\/(api\.ts|queries\.ts|index\.ts|components\/(CompanyEmailChange|EmailChangeDetail)\.svelte)$/,
		why: "the People app reads the email-change schemas only (its staff gateway): the company reads and decisions are the Approvals app's"
	}
];

const norm = (f: string) => f.replaceAll('\\', '/');

/** The chain of modules (`a -> b -> c`) by which each reader loads a module `forbidden` matches. */
export function forbiddenLoads(
	graph: ModuleGraph,
	readers: readonly string[],
	forbidden: RegExp
): string[] {
	return readers.flatMap((f) => {
		const chain = graph.pathTo(f, (target) => forbidden.test(target));
		return chain ? [chain.join(' -> ')] : [];
	});
}

describe('a page of one app reads another app’s piece from a module of its own', () => {
	const P = 'src/lib/features/payments';
	const TRAY = `${P}/components/CustomerAccountTray.svelte`;
	const SCHEMAS = /^src\/lib\/features\/payments\/schemas\.ts$/;
	const tray = (script: string) => `<script lang="ts">\n${script}\n</script>\n<p>credit</p>`;
	const loads = (files: Record<string, string>, forbidden = SCHEMAS) =>
		forbiddenLoads(
			createModuleGraph({ [`${P}/schemas.ts`]: 'export const s = 1;', ...files }),
			Object.keys(files).filter((f) => f === TRAY || f.startsWith('src/lib/features/home/')),
			forbidden
		);

	it('fails a reader that loads the module by any spelling', () => {
		expect(loads({ [TRAY]: tray("import { s } from '../schemas';") })).toHaveLength(1);
		expect(
			loads({ [TRAY]: tray("import { s } from '#lib/features/payments/schemas.ts';") })
		).toHaveLength(1);
		expect(loads({ [TRAY]: tray("import '../schemas.ts';") })).toHaveLength(1);
		expect(loads({ [TRAY]: tray("const lazy = () => import('../schemas');") })).toHaveLength(1);
	});

	it('fails a reader that loads the module through another (the tray reading the view-models)', () => {
		expect(
			loads({
				[TRAY]: tray("import { label } from '../view-models';"),
				[`${P}/view-models.ts`]: "import { s } from './schemas';\nexport const label = s;"
			})
		).toHaveLength(1);
	});

	it('fails Home reading the Purchase feature by a relative path', () => {
		expect(
			loads(
				{
					'src/lib/features/home/x.ts': "export { sum } from '../purchase/view-models';",
					'src/lib/features/purchase/view-models.ts': 'export const sum = 1;'
				},
				/^src\/lib\/features\/purchase\//
			)
		).toHaveLength(1);
	});

	it('passes a type-only import and a module of the piece’s own', () => {
		expect(
			loads({
				[TRAY]: tray(
					"import type { S } from '../schemas';\nimport { f } from '../customer-account-form';"
				),
				[`${P}/customer-account-form.ts`]:
					"import { z } from 'zod';\nexport const f = z.object({});"
			})
		).toEqual([]);
	});

	const graph = createModuleGraph();
	it.each(CROSS_APP)('$readers ($why)', ({ readers, forbidden }) => {
		const files = globSync(readers).map(norm);
		expect(files.length).toBeGreaterThan(0);
		expect(forbiddenLoads(graph, files, forbidden)).toEqual([]);
	});
});
