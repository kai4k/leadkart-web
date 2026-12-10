export const SCAN_GLOBS: string[];
export const TOKEN_SOURCES: string[];
export function withoutComments(src: string): string;
export function findPx(rel: string, src: string): Array<{ line: number; literal: string }>;
