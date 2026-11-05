import { writeFileSync } from "node:fs";
import * as worker from "../../tool/.output/worker/index.mjs";

const model = {
  provider: "fixture-provider", modelId: "fixture-first-batch",
  maxOutputTokens: 1024, temperature: 0, contextWindowTokens: 32768,
  tokenBudgetVersion: "utf8-bytes-v1",
  price: { version: "fixture-only", inputMicrosPerMillion: 0, outputMicrosPerMillion: 0 },
};
const prompt = Object.keys(worker.engineBuilds).map((buildId) => {
  const { engineBuild, adapterVersion, templateVersion, messageAssemblyVersion, schemaVersion, prompt } =
    worker.workshopConfiguration(model, 1, buildId);
  return {
    engineBuild, adapterVersion, templateVersion, messageAssemblyVersion, schemaVersion,
    templates: Object.values(prompt.templates).map(({ id, metadata }) => ({ id, version: metadata.version })),
  };
});
const documentQa = {
  engineBuild: worker.documentQaBuild, templateVersion: worker.documentQaBuild,
  adapterVersion: worker.documentQaExecution, messageAssemblyVersion: worker.documentQaExecution,
  schemaVersion: "document-qa-result-v1",
};
worker.assertQaConfiguration({ ...documentQa, upstreamCommit: "local", model, modelConfigDigest: worker.digest(model),
  provider: model.provider, safeIdempotency: false, priceVersion: model.price.version, maxCost: 1 });
writeFileSync(process.argv[2], JSON.stringify({ prompt, documentQa, targetProfiles: "NOT_RUN" }, null, 2) + "\n");
