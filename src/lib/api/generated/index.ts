/**
 * Generated-code-of-record barrel.
 *
 * Source-of-record: leadkart-go/api/openapi.yaml, as the snapshot beside this file (openapi.yaml, pinned in SOURCE.json).
 * Regenerate via "npm run openapi:codegen". CI gate at "openapi:check"
 * ensures the spec and these files do not drift.
 *
 * Surfaces (the whole contract: tests, tools and types):
 *   - schemas object (bag-style access — schemas.TenantDto)
 *   - Named const exports for direct import per schema
 *   - paths/components/operations types from openapi-types
 *
 * App code imports a schema from its tag's module, `contract/<tag>.ts`, which re-exports one module per schema
 * (scripts/split-contract.mjs), never from here: a bundler places a whole module in one chunk, and this one reaches
 * every schema (tests/unit/scripts/generated-pure.test.ts).
 */

export * from './openapi-zod';
export type { GeneratedEndpoint } from './openapi-zod';
export type { paths, components, operations } from './openapi-types';
