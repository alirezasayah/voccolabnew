# 08 JSON contracts

- Activity config contracts: `src/planner/contracts.ts` (one per format) + `semanticErrors` (answer key consistency, both info-gap owners). They accept all 8 real prototype fixture activities and reject broken ones (tested).
- Provider output contract: `PROVIDER_OUTPUT_SCHEMA` in provider.ts.
- Lesson JSON has a TypeScript type and a server-side minimum check (`cc_validate_lesson`: schemaVersion 1, stage ids unique, minutes > 0, sourceStepIds, traceability array). A full JSON Schema for the Lesson object was NOT written; the TS type is the contract and the SQL check is partial.
- The validator is a small JSON-Schema subset (`schema.ts`), not Ajv (no npm).
