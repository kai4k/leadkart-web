/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SaveDocumentSettingsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { DocumentSettingsFields } from './DocumentSettingsFields';

export const SaveDocumentSettingsRequest = /*#__PURE__*/ DocumentSettingsFields.and(
	/*#__PURE__*/ z.object({ expected_version: /*#__PURE__*/ z.number().int().gte(0) }).passthrough()
);
