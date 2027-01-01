import { describe, expect, it } from 'vitest';
import { findViolations as bitsViolations } from '../../../scripts/arch/check-bits-ui-boundary.mjs';
import {
	findImportViolations,
	findManifestViolations
} from '../../../scripts/arch/check-banned-packages.mjs';
import { importSpecifiers } from '../../../scripts/arch/lib/import-specifiers.mjs';

/** Self-test of the two import gates: fixtures, not the repository. */
const FORM = 'src/lib/components/form/X.svelte';
const UI = 'src/lib/components/ui/dialog/dialog.svelte';
const svelte = (script: string) => `<script lang="ts">\n${script}\n</script>\n`;

describe('import-specifiers', () => {
	it.each([
		["import { Dialog } from 'bits-ui';", 'bits-ui'],
		["import type { DateValue } from '@internationalized/date';", '@internationalized/date'],
		["import * as P from 'bits-ui/x';", 'bits-ui/x'],
		["export { Calendar } from 'bits-ui';", 'bits-ui'],
		["import 'bits-ui';", 'bits-ui'],
		["const m = await import('bits-ui');", 'bits-ui'],
		["import {\n a,\n b\n} from 'bits-ui';", 'bits-ui'],
		// on the same line as the opening <script> tag (nothing but `>` before the import)
		['<script lang="ts">import { Dialog } from \'bits-ui\';</script>', 'bits-ui'],
		["<script>import 'bits-ui';</script>", 'bits-ui'],
		// a dynamic import written with a template literal
		['const m = await import(`bits-ui`);', 'bits-ui']
	])('reads %j', (src, specifier) => {
		expect(
			importSpecifiers(src, src.startsWith('<') ? 'A.svelte' : 'a.ts').map((i) => i.specifier)
		).toEqual([specifier]);
	});

	it('ignores comments and text that only mentions a package', () => {
		expect(importSpecifiers("// import x from 'bits-ui'")).toEqual([]);
		expect(importSpecifiers("/* import x from 'bits-ui' */")).toEqual([]);
		expect(importSpecifiers("<!-- import x from 'bits-ui' -->", 'A.svelte')).toEqual([]);
		expect(importSpecifiers('const s = "import x from \'bits-ui\'";')).toEqual([]);
		expect(importSpecifiers("const note = 'bits-ui';")).toEqual([]);
	});

	it.each([
		['a.ts', "const glob = 'src/**';\nimport x from 'bits-ui';\n/** doc */"],
		['a.ts', "const open = '<!--';\nimport x from 'bits-ui';\nconst close = '-->';"],
		['A.svelte', "<script>\n\tconst g = '/*';\n\timport x from 'bits-ui';\n\t/* c */\n</script>"]
	])('is not blinded by comment marks inside a string: %s %j', (file, src) => {
		expect(importSpecifiers(src, file).map((i) => i.specifier)).toEqual(['bits-ui']);
	});

	it('reports the line of the import', () => {
		expect(importSpecifiers("const a = 1;\n\nimport x from 'm';")[0]?.line).toBe(3);
	});
});

describe('check-bits-ui-boundary', () => {
	it.each([
		['a .ts file', 'src/lib/features/x/api.ts', "import { Dialog } from 'bits-ui';"],
		['a form component', FORM, svelte("import { Combobox } from 'bits-ui';")],
		['a type-only import', FORM, svelte("import type { DateRange } from 'bits-ui';")],
		['a subpath', FORM, svelte("import { x } from 'bits-ui/internal';")],
		['a dynamic import', 'src/routes/x.ts', "const m = await import('bits-ui');"],
		['a re-export', 'src/lib/x/index.ts', "export { Tabs } from 'bits-ui';"],
		['a test', 'tests/unit/x.test.ts', "import { Dialog } from 'bits-ui';"],
		[
			'a story',
			'src/lib/components/form/X.stories.svelte',
			svelte("import { Select } from 'bits-ui';")
		],
		[
			'a look-alike folder that is not the allowed one',
			'src/lib/components/ui-extra/x.svelte',
			svelte("import { Dialog } from 'bits-ui';")
		]
	])('refuses %s', (_name, rel, src) => {
		expect(bitsViolations(rel, src).length).toBeGreaterThan(0);
	});

	it('allows bits-ui under src/lib/components/ui, including nested folders and Windows paths', () => {
		const src = svelte("import { Dialog } from 'bits-ui';");
		expect(bitsViolations(UI, src)).toEqual([]);
		expect(bitsViolations('src\\lib\\components\\ui\\dialog\\dialog.svelte', src)).toEqual([]);
	});

	it('does not flag another package, a comment or a string', () => {
		expect(bitsViolations(FORM, svelte("import { cn } from '#lib/utils/cn.ts';"))).toEqual([]);
		expect(bitsViolations(FORM, svelte("// import { Dialog } from 'bits-ui';"))).toEqual([]);
		expect(bitsViolations(FORM, svelte("const doc = 'bits-ui is only in ui/';"))).toEqual([]);
		expect(bitsViolations(FORM, svelte("import x from 'bits-ui-extras';"))).toEqual([]);
	});
});

describe('check-banned-packages', () => {
	it.each([
		'vaul-svelte',
		'lucide-svelte',
		'mode-watcher',
		'lucide-svelte/icons/x',
		'tailwind-variants'
	])('refuses an import of %s', (pkg) => {
		expect(findImportViolations(`import x from '${pkg}';`)).toHaveLength(1);
	});

	// the names are built, or this file would name the scanner itself
	const CORE = ['axe', 'core'].join('-');
	const SCRIPT = ['axe', 'min.js'].join('.');
	it.each([
		['an import', `import AxeBuilder from '@${CORE}/playwright';`],
		['a require', `const AxeBuilder = require('@${CORE}/playwright');`],
		['the engine itself', `import axe from '${CORE}';`],
		['a resolve under another name', `const at = load.resolve('${CORE}');`],
		['an injected script', `await page.addScriptTag({ path: 'node_modules/${CORE}/${SCRIPT}' });`],
		['an injected URL', `await page.addScriptTag({ url: '//cdn.example/${SCRIPT}' });`]
	])('lets only its owner name the axe scanner: %s', (_name, src) => {
		expect(findImportViolations(src, 'tests/e2e/x.spec.ts')).toHaveLength(1);
		expect(findImportViolations(src, 'tests/e2e/helpers/axe.ts')).toEqual([]);
	});

	it('sees a banned package that is required', () => {
		expect(findImportViolations("require('mode-watcher');")).toHaveLength(1);
	});

	it('allows the replacements and look-alikes', () => {
		expect(findImportViolations("import { Check } from '@lucide/svelte';")).toEqual([]);
		expect(findImportViolations("import Check from '@lucide/svelte/icons/check';")).toEqual([]);
		expect(findImportViolations("import { x } from 'mode-watcher-fork';")).toEqual([]);
	});

	it('refuses a banned name in any dependency field of package.json', () => {
		for (const field of [
			'dependencies',
			'devDependencies',
			'peerDependencies',
			'optionalDependencies'
		])
			expect(
				findManifestViolations(JSON.stringify({ [field]: { 'vaul-svelte': '^1.0.0' } }))
			).toEqual([`${field}.vaul-svelte`]);
	});

	it('passes a manifest without them', () => {
		expect(
			findManifestViolations(
				JSON.stringify({ dependencies: { 'bits-ui': '^2.21.0', '@lucide/svelte': '^1.0.0' } })
			)
		).toEqual([]);
		expect(findManifestViolations('{}')).toEqual([]);
	});
});
