/**
 * The Vitest files a pull request must run: `node scripts/ci/affected-tests.mjs <base ref>`.
 * Prints them space-separated on one line; prints nothing when the whole suite must run.
 */
import { execFileSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cruise } from 'dependency-cruiser';

// What these change, the import graph cannot say.
const RUN_ALL =
	/^(package(-lock)?\.json|\.nvmrc|(vite|vitest|svelte)\.config\.\w+|tsconfig[^/]*\.json|tests\/unit\/(setup\.ts|stubs\/)|tests\/support\/|\.github\/|scripts\/ci\/)/;
// A test that reads files or runs a script depends on files the import graph does not see.
const READS_FILES =
	/node:(fs|child_process)|from ['"](fs|child_process)|import\.meta\.glob|\?raw\b|\b(readFile|readdir|glob)(Sync)?\(/;

/**
 * `git diff --name-status` lines. A deleted or renamed file has left the graph, so everything runs.
 * @param {string[]} diff
 */
export const runsEverything = (diff) =>
	diff.some((line) => /^[DR]/.test(line) || RUN_ALL.test(line.slice(line.lastIndexOf('\t') + 1)));

/**
 * Whether a test file reads files itself or through a test helper that does.
 * @param {string} source
 * @param {string[]} helpers
 */
export const readsFiles = (source, helpers) =>
	READS_FILES.test(source) || helpers.some((name) => source.includes(`/${name}'`));

/**
 * Every module that imports one of `files`, directly or not, from dependency-cruiser's graph. `vitest --changed`
 * answers the same but transforms the whole suite to do it (minutes); this takes seconds.
 * @param {string[]} files
 */
async function importersOf(files) {
	const { options } = createRequire(import.meta.url)('../../.dependency-cruiser.cjs');
	const escaped = files.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
	const { output } = await cruise(
		['src', 'tests'],
		{
			...options,
			// the lint gate leaves tests and generated types out of its graph; here they are what is asked about
			exclude: { path: ['node_modules', '^\\.svelte-kit/'] },
			reaches: { path: `^(${escaped.join('|')})$` }
		},
		options.enhancedResolveOptions
	);
	// no outputType asked for, so the output is the result object, never a report string
	if (typeof output === 'string') throw new Error(output);
	return output.modules.map((m) => m.source);
}

// the `built` project's: it reads build/ and runs in the build job
const built = (/** @type {string} */ path) => path.endsWith('service-worker/precache.test.ts');
const read = (/** @type {string} */ path) => readFileSync(path, 'utf8');
const posix = (/** @type {string} */ path) => path.replaceAll('\\', '/');

/** @param {string} base */
async function select(base) {
	const git = (/** @type {string[]} */ ...args) =>
		execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);
	if (runsEverything(git('diff', '--name-status', `${base}...HEAD`))) return [];

	const helpers = globSync(['tests/unit/**/*.ts', 'tests/support/**/*.ts'])
		.filter((f) => !f.endsWith('.test.ts') && READS_FILES.test(read(f)))
		.map((f) => basename(f, '.ts'));
	const always = globSync(['tests/unit/**/*.test.ts', 'src/**/*.test.ts'])
		.map(posix)
		.filter((f) => !built(f) && readsFiles(read(f), helpers));

	const changed = git('diff', '--name-only', `${base}...HEAD`);
	const affected = changed.length ? await importersOf(changed) : [];

	return [
		...new Set([...always, ...affected.filter((f) => f.endsWith('.test.ts') && !built(f))])
	].sort();
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	const files = await select(process.argv[2]);
	console.error(files.length ? `${files.length} test files affected` : 'the whole suite runs');
	console.log(files.join(' '));
}
