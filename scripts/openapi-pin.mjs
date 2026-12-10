/**
 * The branch `openapi:codegen -- --update` records in SOURCE.json beside the pinned commit. A checkout on a branch names
 * it. A detached checkout (a worktree at a merge commit) has none: git calls it `HEAD`, which says nothing about where the
 * commit lives, so the run must be told (`--branch <name>`, else `LEADKART_GO_BRANCH`) and otherwise refuses.
 */

/**
 * @param {{ abbrevRef: string, flag?: string, env?: string }} input `abbrevRef` is `git rev-parse --abbrev-ref HEAD`
 * @returns {string} the branch to record
 */
export function pinnedBranch({ abbrevRef, flag, env }) {
	const named = [flag, env].map((b) => b?.trim()).find((b) => b);
	if (named) return named;
	const current = abbrevRef.trim();
	if (current && current !== 'HEAD') return current;
	throw new Error(
		'the Go checkout is detached (HEAD): name the branch the commit is on with --branch <name> or LEADKART_GO_BRANCH'
	);
}

/**
 * `--branch <name>` or `--branch=<name>` among the arguments.
 * @param {readonly string[]} argv
 * @returns {string | undefined}
 */
export function branchArg(argv) {
	const i = argv.indexOf('--branch');
	if (i >= 0) return argv[i + 1];
	return argv.find((a) => a.startsWith('--branch='))?.slice('--branch='.length);
}
