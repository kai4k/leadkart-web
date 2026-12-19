/**
 * The tag of the Go images built from the contract commit this web was generated against
 * (`src/lib/api/generated/SOURCE.json`), so the live suite and the types are about the same Go.
 *
 *   node scripts/live/go-image-tag.mjs           prints sha-<first 7 of the commit>
 *   node scripts/live/go-image-tag.mjs --check   also fails when ghcr.io has no image for it
 *
 * `--check` needs `docker` logged in to ghcr.io and the owner in GITHUB_REPOSITORY_OWNER.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SOURCE = 'src/lib/api/generated/SOURCE.json';

/**
 * True when the command exits 0.
 *
 * @param {string} command
 * @param {string[]} args
 */
function succeeds(command, args) {
	try {
		execFileSync(command, args, { stdio: 'ignore' });
		return true;
	} catch {
		return false;
	}
}

/**
 * @param {string[]} args
 * @returns {number} the exit code
 */
export function main(
	args,
	{
		read = () => readFileSync(SOURCE, 'utf8'),
		run = succeeds,
		owner = process.env.GITHUB_REPOSITORY_OWNER,
		print = console.log,
		fail = console.error
	} = {}
) {
	let commit;
	try {
		({ commit } = JSON.parse(read()));
	} catch {
		commit = undefined;
	}
	// it becomes part of an image reference and a docker argument: a full SHA, nothing else
	if (typeof commit !== 'string' || !/^[0-9a-f]{40}$/.test(commit)) {
		fail(`no commit in ${SOURCE}: run npm run openapi:sync`);
		return 1;
	}

	const tag = `sha-${commit.slice(0, 7)}`;
	if (args.includes('--check')) {
		if (!owner) {
			fail('set GITHUB_REPOSITORY_OWNER to the owner of the Go images');
			return 1;
		}
		const image = `ghcr.io/${owner.toLowerCase()}/leadkart-go-api:${tag}`;
		if (!run('docker', ['manifest', 'inspect', image])) {
			fail(`no Go image for SOURCE.json commit ${commit}: regenerate against a pushed main head`);
			return 1;
		}
	}
	print(tag);
	return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	process.exit(main(process.argv.slice(2)));
}
