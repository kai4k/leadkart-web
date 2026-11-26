import { rmSync } from 'node:fs';
import { SUPERADMIN_STATE } from './helpers.ts';

/**
 * After the last live spec: the Super Admin's cookies (a refresh token among them) do not stay on disk. The file is
 * gitignored, but it is a live credential for as long as Go honours the token.
 */
export default function globalTeardown(): void {
	rmSync(SUPERADMIN_STATE, { force: true });
}
