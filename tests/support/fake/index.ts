/**
 * Test data from Go's generated contract (`src/lib/api/generated/openapi-zod.ts`) with a seeded faker. Runner-agnostic:
 * a spec or unit test imports the factories through its runner's adapter (`./playwright.ts`, `./vitest.ts`), which
 * makes the running test's title the default seed; a module shared by both runners imports this barrel and passes
 * `{ seed }` (or names the record's id).
 */
export { FAKE_NOW } from './clock.ts';
export { exact, fake, type Overrides } from './fake.ts';
export * from './fake-record-factories.ts';
export { sampleRegex } from './regex.ts';
export { titleSeed } from './seed.ts';
