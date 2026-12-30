import { describe, expect, it } from 'vitest';
import {
	createModuleGraph,
	exportsOf,
	importsOf,
	resolveSpec
} from '../../support/module-graph.ts';

const specs = (source: string, file = 'a.ts') =>
	importsOf(source, file).map(
		({ spec, kind, typeOnly }) => `${kind} ${spec}${typeOnly ? ' (type)' : ''}`
	);

describe('the module graph the contract tests share', () => {
	it('reads every import form of a TypeScript module, over several lines', () => {
		const source = [
			"import {\n\ta,\n\tb as c\n} from '../schemas';",
			"import d from './d.svelte';",
			"import * as e from '#lib/e.ts';",
			"import './side-effect';",
			"import type { F } from './f.ts';",
			"export { g } from './g';",
			"export * from './h';",
			"export * as i from './i';",
			"export type { J } from './j';",
			"const k = () => import('./k.svelte');",
			"type L = import('./l').L;",
			"const m = 'import(\"./not-a-module\")'; // import './nor-this'",
			"const re = /from '.\\/regex'/;"
		].join('\n');
		expect(specs(source)).toEqual([
			'import ../schemas',
			'import ./d.svelte',
			'import #lib/e.ts',
			'import ./side-effect',
			'import ./f.ts (type)',
			'export ./g',
			'export ./h',
			'export ./i',
			'export ./j (type)',
			'dynamic ./k.svelte'
		]);
	});

	it('names the bindings each import takes, value ones only', () => {
		const [named, star, side] = importsOf(
			"import { a, b as c, type T } from './x';\nimport * as ns from './y';\nimport './z';",
			'a.ts'
		);
		expect(named!.bindings).toEqual([
			{ imported: 'a', local: 'a' },
			{ imported: 'b', local: 'c' }
		]);
		expect(star!.bindings).toEqual([{ imported: '*', local: 'ns' }]);
		expect(side!.bindings).toEqual([]);
	});

	it('reads a Svelte component: both scripts and the markup’s dynamic imports', () => {
		const source = [
			'<script module lang="ts">',
			"\texport { default as Re } from './re.svelte';",
			'</script>',
			'<script lang="ts">',
			"\timport type { T } from './types.ts';",
			"\timport { a, type B } from '#lib/a.ts';",
			"\timport Child from './Child.svelte';",
			'\tlet { x }: { x: T } = $props();',
			'</script>',
			'<p>import "./not-markup"</p>',
			"<Child load={() => import('./Lazy.svelte')} />"
		].join('\n');
		expect(specs(source, 'C.svelte')).toEqual([
			'export ./re.svelte',
			'import ./types.ts (type)',
			'import #lib/a.ts',
			'import ./Child.svelte',
			'dynamic ./Lazy.svelte'
		]);
		const a = importsOf(source, 'C.svelte').find((i) => i.spec === '#lib/a.ts');
		expect(a!.bindings).toEqual([{ imported: 'a', local: 'a' }]);
	});

	it('lists the value names a module exports, not its types', () => {
		const source = [
			"export { default as A, b } from './a';",
			"export * as C from './c';",
			"export type { D } from './d';",
			"export { type E, F } from './e';",
			'export const g = 1, h = 2;',
			'export function i() {}',
			'export interface J {}',
			'export type K = 1;',
			'const l = 1;\nexport { l as L };'
		].join('\n');
		expect([...exportsOf(source, 'x.ts')].sort()).toEqual(['A', 'C', 'F', 'L', 'b', 'g', 'h', 'i']);
	});

	it('resolves relative and #lib specifiers to a file, and leaves a package alone', () => {
		const files = new Set([
			'src/lib/features/payments/schemas.ts',
			'src/lib/features/payments/index.ts',
			'src/lib/features/payments/store.svelte.ts',
			'src/lib/features/payments/components/Tray.svelte'
		]);
		const has = (f: string) => files.has(f);
		const from = 'src/lib/features/payments/components/Tray.svelte';
		expect(resolveSpec(from, '../schemas', has)).toBe('src/lib/features/payments/schemas.ts');
		expect(resolveSpec(from, '../schemas.ts', has)).toBe('src/lib/features/payments/schemas.ts');
		expect(resolveSpec(from, '..', has)).toBe('src/lib/features/payments/index.ts');
		expect(resolveSpec(from, '../store.svelte', has)).toBe(
			'src/lib/features/payments/store.svelte.ts'
		);
		expect(resolveSpec(from, '#lib/features/payments/schemas.ts', has)).toBe(
			'src/lib/features/payments/schemas.ts'
		);
		expect(resolveSpec(from, '$lib/features/payments', has)).toBe(
			'src/lib/features/payments/index.ts'
		);
		expect(resolveSpec(from, 'zod', has)).toBeUndefined();
		expect(resolveSpec(from, '$app/state', has)).toBeUndefined();
	});

	describe('reach', () => {
		const target = (f: string) => f === 'src/x/schemas.ts';
		const reach = (files: Record<string, string>) =>
			createModuleGraph(files).pathTo('src/x/Tray.svelte', target);
		const tray = (script: string) => `<script lang="ts">\n${script}\n</script>\n<p>tray</p>`;

		it('follows imports transitively and names the chain', () => {
			expect(
				reach({
					'src/x/Tray.svelte': tray("import { label } from './view-models';"),
					'src/x/view-models.ts': "export { s as label } from './schemas';",
					'src/x/schemas.ts': 'export const s = 1;'
				})
			).toEqual(['src/x/Tray.svelte', 'src/x/view-models.ts', 'src/x/schemas.ts']);
		});

		it('follows side-effect, barrel and dynamic imports, not packages', () => {
			const files = (script: string) => ({
				'src/x/Tray.svelte': tray(script),
				'src/x/index.ts': "export * from './schemas.ts';",
				'src/x/schemas.ts': 'export const s = 1;'
			});
			expect(reach(files("import './schemas';"))).toBeDefined();
			expect(reach(files("import { s } from '.';"))).toBeDefined();
			expect(reach(files("const lazy = () => import('./schemas.ts');"))).toBeDefined();
			expect(reach(files("import { z } from 'zod';"))).toBeUndefined();
		});

		it('does not follow a type-only import: it loads nothing', () => {
			expect(
				reach({
					'src/x/Tray.svelte': tray("import type { S } from './schemas';"),
					'src/x/schemas.ts': 'export type S = 1;'
				})
			).toBeUndefined();
		});

		it('stops at a cycle', () => {
			expect(
				reach({
					'src/x/Tray.svelte': tray("import './a';"),
					'src/x/a.ts': "import './b';",
					'src/x/b.ts': "import './a';"
				})
			).toBeUndefined();
		});

		it('reads the real tree when given no files', () => {
			const graph = createModuleGraph();
			expect(
				graph.pathTo('src/lib/utils/cn.ts', (f) => f.startsWith('node_modules/'))
			).toBeUndefined();
			expect(graph.edges('src/lib/features/auth/auth-screens.ts').map((e) => e.target)).toContain(
				'src/lib/features/auth/components/SigninForm.svelte'
			);
		});
	});
});
