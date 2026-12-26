export const BANNED: string[];
export const OWNED: Record<string, string>;
export function findImportViolations(
	src: string,
	rel?: string
): Array<{ line: number; specifier: string }>;
export function findManifestViolations(packageJson: string): string[];
