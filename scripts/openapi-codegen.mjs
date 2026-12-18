/**
 * Regenerates src/lib/api/generated/* from the Go OpenAPI spec (the source of truth), reproducibly: the spec is a
 * snapshot committed beside the output (`generated/openapi.yaml`), taken at a PINNED commit of the Go repo that
 * src/lib/api/generated/SOURCE.json records, never the Go working tree. So the generator needs no Go checkout, and CI
 * runs `openapi:check` on every change: a hand edit of a generated module fails it.
 *
 *   npm run openapi:codegen              regenerate from the snapshot
 *   npm run openapi:codegen -- --update  re-pin to the Go repo's current HEAD commit: refresh the snapshot from it,
 *                                        regenerate
 *   npm run openapi:check                regenerate from the snapshot, fail if the working tree under generated/
 *                                        changed (incl. untracked files)
 *
 * Go repo ($LEADKART_GO_DIR, default ../leadkart-go): needed by --update only. Where a checkout holds the pinned commit,
 * every run also checks that the snapshot is that commit's spec byte for byte (a snapshot edited by hand fails).
 * SOURCE.json records the repo, the commit and the spec path: the commit is the pin. No branch is recorded: a branch
 * moves, names nothing the commit does not, and a detached checkout (a worktree at a merge commit) has none.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const OUT = 'src/lib/api/generated';
const SOURCE_FILE = `${OUT}/SOURCE.json`;
/** The pinned spec; .prettierignore leaves it alone, so its bytes stay Go's. */
const SNAPSHOT = `${OUT}/openapi.yaml`;
/** `git show` of the full spec; spawnSync's 1 MB default would reject a large one. */
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
const SPEC_PATH_IN_REPO = 'api/openapi.yaml';
/** Go's oldest-first table: the web's settleOldestFirst is tested against the same cases. Pinned like the spec. */
const CASES_PATH_IN_REPO = 'internal/common/settlement/testdata/oldest_first_cases.json';
const CASES_SNAPSHOT = `${OUT}/oldest-first-cases.json`;
const goDir = resolve(process.env.LEADKART_GO_DIR ?? '../leadkart-go');
const hasGo = existsSync(join(goDir, '.git'));
const args = new Set(process.argv.slice(2));
const update = args.has('--update');
const check = args.has('--check');
const require = createRequire(import.meta.url);

function fail(message) {
	console.error(`[openapi] ${message}`);
	process.exit(1);
}

/** Runs a command with an args array (no shell, so paths with spaces/metacharacters are safe). */
function run(cmd, cmdArgs, opts = {}) {
	const r = spawnSync(cmd, cmdArgs, {
		encoding: 'utf8',
		shell: false,
		maxBuffer: MAX_OUTPUT_BYTES,
		...opts
	});
	if (r.error) {
		// spawnSync reports an overflowing stdout/stderr as an error too; it did start.
		const tooLarge = r.error.code === 'ENOBUFS';
		fail(
			tooLarge
				? `${cmd} output exceeded ${MAX_OUTPUT_BYTES / 1024 / 1024} MB: ${r.error.message}`
				: `${cmd} failed to start: ${r.error.message}`
		);
	}
	return r;
}
const git = (...gitArgs) => run('git', ['-C', goDir, ...gitArgs]);

/** Runs a dependency's CLI through node directly (npx/.cmd shims need a shell on Windows). */
function runPackageBin(pkg, binArgs) {
	const manifestPath = require.resolve(`${pkg}/package.json`);
	const { bin } = JSON.parse(readFileSync(manifestPath, 'utf8'));
	const rel = typeof bin === 'string' ? bin : (bin[pkg] ?? Object.values(bin)[0]);
	const r = run(process.execPath, [join(dirname(manifestPath), rel), ...binArgs], {
		stdio: 'inherit',
		encoding: undefined
	});
	if (r.status !== 0) fail(`${pkg} exited with ${r.status}`);
}

let source;
if (update) {
	if (!hasGo) fail(`leadkart-go checkout not found at ${goDir}; set LEADKART_GO_DIR`);
	const commit = git('rev-parse', 'HEAD');
	if (commit.status !== 0) fail(`cannot read HEAD of ${goDir}: ${commit.stderr.trim()}`);
	source = {
		repo: 'leadkart-go',
		commit: commit.stdout.trim(),
		spec: SPEC_PATH_IN_REPO
	};
	const show = git('show', `${source.commit}:${source.spec}`);
	if (show.status !== 0)
		fail(`cannot read ${source.spec} at ${source.commit}: ${show.stderr.trim()}`);
	writeFileSync(SNAPSHOT, show.stdout);
	const cases = git('show', `${source.commit}:${CASES_PATH_IN_REPO}`);
	if (cases.status !== 0)
		fail(`cannot read ${CASES_PATH_IN_REPO} at ${source.commit}: ${cases.stderr.trim()}`);
	writeFileSync(CASES_SNAPSHOT, cases.stdout);
} else {
	if (!existsSync(SOURCE_FILE)) fail(`${SOURCE_FILE} not found; run with --update to pin a commit`);
	if (!existsSync(SNAPSHOT)) fail(`${SNAPSHOT} not found; run with --update to take it`);
	source = JSON.parse(readFileSync(SOURCE_FILE, 'utf8'));
	if (!existsSync(CASES_SNAPSHOT))
		fail(`${CASES_SNAPSHOT} not found; run with --update to take it`);
	if (hasGo) {
		const show = git('show', `${source.commit}:${source.spec}`);
		if (show.status !== 0) {
			console.log(
				`[openapi] ${goDir} does not hold ${source.commit.slice(0, 12)}: the snapshot is not compared`
			);
		} else if (show.stdout !== readFileSync(SNAPSHOT, 'utf8')) {
			fail(
				`${SNAPSHOT} is not ${source.spec} at ${source.commit.slice(0, 12)}. ` +
					`Restore it (git checkout -- ${SNAPSHOT}) or re-pin with: npm run openapi:codegen -- --update`
			);
		}
		const cases = git('show', `${source.commit}:${CASES_PATH_IN_REPO}`);
		if (cases.status === 0 && cases.stdout !== readFileSync(CASES_SNAPSHOT, 'utf8'))
			fail(`${CASES_SNAPSHOT} is not ${CASES_PATH_IN_REPO} at ${source.commit.slice(0, 12)}.`);
	}
}

runPackageBin('openapi-typescript', [SNAPSHOT, '-o', `${OUT}/openapi-types.ts`]);
runPackageBin('openapi-zod-client', [SNAPSHOT, '-o', `${OUT}/openapi-zod.ts`, '--export-schemas']);
const strip = run(process.execPath, ['scripts/strip-zodios.mjs', `${OUT}/openapi-zod.ts`], {
	stdio: 'inherit',
	encoding: undefined
});
if (strip.status !== 0) fail('strip-zodios failed');
// one module per schema and a re-export module per tag (contract/), so a page loads only the schemas it reads
const split = run(
	process.execPath,
	['scripts/split-contract.mjs', `${OUT}/openapi-zod.ts`, SNAPSHOT],
	{
		stdio: 'inherit',
		encoding: undefined
	}
);
if (split.status !== 0) fail('split-contract failed');

// Deterministic: no timestamps.
writeFileSync(SOURCE_FILE, `${JSON.stringify(source, null, '\t')}\n`);
runPackageBin('prettier', ['--write', OUT]);
console.log(`[openapi] generated from ${source.repo}@${source.commit.slice(0, 12)}`);

if (check) {
	const status = run('git', ['status', '--porcelain', '--', OUT]);
	if (status.status !== 0) fail(`git status failed: ${status.stderr.trim()}`);
	if (status.stdout.trim() !== '') {
		console.error(status.stdout);
		const diff = run('git', ['diff', '--stat', '--', OUT]);
		console.error(diff.stdout);
		fail(
			`${OUT} is out of date with its snapshot (${source.commit.slice(0, 12)}). ` +
				`Run: npm run openapi:codegen, review and commit the result.`
		);
	}
	console.log('[openapi] openapi:check passed');
}
