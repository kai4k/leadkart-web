export function isRegistrySpec(spec: string): boolean;
export function findUrlDependencyViolations(
	packageJson: string,
	packageLock: string,
	allow: Record<string, { spec: string; resolved: string; integrity: string; why: string }>
): string[];
