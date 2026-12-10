/**
 * The branch `openapi:codegen -- --update` records in SOURCE.json beside the pinned commit. A checkout on a branch names
 * it; a detached checkout (a worktree at a merge commit) has none, so the run must be told which branch the commit is
 * on (`--branch <name>` or `LEADKART_GO_BRANCH`) and refuses to record `HEAD`.
 */
import { describe, expect, it } from 'vitest';
import { branchArg, pinnedBranch } from '../../../scripts/openapi-pin.mjs';

describe('pinnedBranch', () => {
	it('records the branch the checkout is on', () => {
		expect(pinnedBranch({ abbrevRef: 'feat/workbook-importer' })).toBe('feat/workbook-importer');
	});

	it('a named branch wins: the flag, then the environment', () => {
		expect(pinnedBranch({ abbrevRef: 'HEAD', flag: 'main', env: 'other' })).toBe('main');
		expect(pinnedBranch({ abbrevRef: 'HEAD', env: 'feat/workbook-importer' })).toBe(
			'feat/workbook-importer'
		);
	});

	it('refuses a detached checkout that names no branch', () => {
		expect(() => pinnedBranch({ abbrevRef: 'HEAD' })).toThrow(/--branch|LEADKART_GO_BRANCH/);
		expect(() => pinnedBranch({ abbrevRef: 'HEAD', flag: ' ', env: '' })).toThrow();
	});
});

describe('branchArg', () => {
	it('reads --branch <name> and --branch=<name>', () => {
		expect(branchArg(['--update', '--branch', 'main'])).toBe('main');
		expect(branchArg(['--branch=feat/x', '--update'])).toBe('feat/x');
		expect(branchArg(['--update'])).toBeUndefined();
	});
});
