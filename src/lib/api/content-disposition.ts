/** The file name a `Content-Disposition` header carries: `filename*=UTF-8''` wins over `filename`. */
const EXTENDED = /filename\*\s*=\s*UTF-8''([^;]+)/i;
const PLAIN = /filename\s*=\s*(?:"((?:\\.|[^"\\])*)"|([^;]+))/i;

function decode(value: string): string | undefined {
	try {
		return decodeURIComponent(value);
	} catch {
		return undefined;
	}
}

/** Only the last segment: a header never chooses a folder. */
const baseName = (value: string | undefined): string | undefined => {
	const name = value?.split(/[/\\]/).at(-1)?.trim();
	return name && name !== '.' && name !== '..' ? name : undefined;
};

export function dispositionName(header: string | null): string | undefined {
	if (!header) return undefined;
	const extended = EXTENDED.exec(header)?.[1];
	const plain = PLAIN.exec(header);
	return (
		baseName(extended === undefined ? undefined : decode(extended.trim())) ??
		// a quoted name's `\x` is the character `x`, not a path separator
		baseName(plain?.[1]?.replace(/\\(.)/g, '$1') ?? plain?.[2])
	);
}
