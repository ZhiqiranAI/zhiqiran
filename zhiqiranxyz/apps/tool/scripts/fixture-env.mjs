import net from "node:net";
let guard = false;
try {
  net.connect({ host: "198.51.100.1", port: 443 });
} catch (e) {
  guard = e.message === "TOOL_FIXTURE_NETWORK_DENIED";
}
console.log(
  JSON.stringify({
    mode: process.env.TOOL_ADAPTER_MODE,
    fixture: process.env.TOOL_LOCAL_FIXTURE,
    guard,
    keys: Object.keys(process.env).sort(),
  }),
);
if (!guard) process.exitCode = 1;
