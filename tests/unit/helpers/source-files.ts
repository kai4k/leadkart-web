import { readdirSync } from 'node:fs';
import { join } from 'node:path';

interface SourceFilesOptions {
	/** Keep only the files whose name matches (default: every file). */
	match?: RegExp;
	/** Drop the files whose name matches (stories, for example). */
	skipFile?: RegExp;
	/** Directory names never entered, at any depth (`generated`, for example). */
	skipDir?: readonly string[];
}

/**
 * Every file below `root`, depth first, as `join(root, ...)` paths. The one recursive walker the source-scanning
 * tests share: a scan of `src` reads the files this returns, so keep the filter here rather than after the walk.
 */
export function sourceFiles(root: string, options: SourceFilesOptions = {}): string[] {
	const { match, skipFile, skipDir = [] } = options;
	return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
		const path = join(root, entry.name);
		if (entry.isDirectory()) return skipDir.includes(entry.name) ? [] : sourceFiles(path, options);
		if (match && !match.test(entry.name)) return [];
		if (skipFile?.test(entry.name)) return [];
		return [path];
	});
}
