import { validateProduction } from "./production-policy.mjs";
import { assertToolNode } from './runtime-policy.mjs';
assertToolNode();
validateProduction(process.env);
// Durable Worker composition is exported in the built entry. Model adapter is F10.
// Do not consume a queued model task with a contract-probe fallback.
throw Error("TOOL_ENGINE_ADAPTER_NOT_CONFIGURED_F10");
