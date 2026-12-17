/**
 * The web image's two stages (review prodweb-A-rest M3): the build stage is Chainguard's `node:latest-dev` (glibc,
 * with a shell and npm), the runtime Chainguard's `node:latest`, both pinned by digest. Same libc and the same Node
 * build cycle by construction, so a native production dependency built in the first runs in the second.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dockerfile = readFileSync('Dockerfile', 'utf8');
const froms = [...dockerfile.matchAll(/^FROM\s+(\S+)\s+AS\s+(\w+)/gm)].map((m) => ({
	image: m[1]!,
	stage: m[2]!
}));

describe('Dockerfile', () => {
	it('builds on chainguard node:latest-dev and runs on chainguard node:latest, both pinned by digest', () => {
		expect(froms.map((f) => f.stage)).toEqual(['build', 'runtime']);
		expect(froms[0]!.image).toMatch(/^cgr\.dev\/chainguard\/node:latest-dev@sha256:[0-9a-f]{64}$/);
		expect(froms[1]!.image).toMatch(/^cgr\.dev\/chainguard\/node:latest@sha256:[0-9a-f]{64}$/);
	});

	it('the build stage runs as root on purpose; the runtime as the non-root uid 65532', () => {
		const build = dockerfile.slice(
			dockerfile.indexOf('AS build'),
			dockerfile.indexOf('AS runtime')
		);
		expect(build).toMatch(/^USER root$/m);
		const runtime = dockerfile.slice(dockerfile.indexOf('AS runtime'));
		expect(runtime).toMatch(/^USER 65532(:65532)?$/m);
	});
});
