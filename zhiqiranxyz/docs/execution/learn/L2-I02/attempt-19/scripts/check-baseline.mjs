import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const prior = JSON.parse(readFileSync(new URL("expected-ledger.json", import.meta.url))).baseline;
const output = readFileSync(process.argv[2], "utf8");
assert(output.includes("WORKER_PAYLOAD_DIGEST_OK"));
const ledger = output.split("\n").filter((line) => line.startsWith("{")).map(JSON.parse)
  .find((line) => line.requests);
assert.deepEqual(ledger.database, { db: "zhiqiranxyztest", tls: true });
for (const [leg, expected] of Object.entries(prior)) {
  assert.deepEqual(ledger.requests.find(({ scenario }) => scenario === leg), expected);
}
assert(!ledger.requests.some(({ scenario }) => scenario === "b-r3"));
console.log(JSON.stringify({ result: "PRECHECK_PASS", existingAReused: true, bR3Present: false }));
