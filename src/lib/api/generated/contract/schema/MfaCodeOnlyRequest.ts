/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MfaCodeOnlyRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MfaCode } from './MfaCode';

export const MfaCodeOnlyRequest = /*#__PURE__*/ z.object({ code: MfaCode }).passthrough();
