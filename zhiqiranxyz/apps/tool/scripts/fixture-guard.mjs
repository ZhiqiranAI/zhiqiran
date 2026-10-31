import net from "node:net";
import dns from "node:dns";
import dgram from "node:dgram";
import { syncBuiltinESMExports } from "node:module";
// Guard the transport, including fetch/undici, TLS, SDKs and DNS-based sockets.
// Loopback sockets are needed for local SSR, Vite and controlled HTTP tests.
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const value = Array.isArray(args[0]) ? args[0][0] : args[0];
  const options = typeof value === "object" && value !== null ? value : null;
  const host =
    options?.host ?? (typeof args[1] === "string" ? args[1] : undefined);
  const pipe =
    options?.path ??
    (typeof value === "string" && !/^\d+$/.test(value) ? value : undefined);
  if (pipe) throw new Error("TOOL_FIXTURE_NETWORK_DENIED");
  if (!["127.0.0.1", "::1", "localhost"].includes(host ?? "localhost")) {
    throw new Error("TOOL_FIXTURE_NETWORK_DENIED");
  }
  if (host === "localhost") {
    // Do not permit a custom lookup or resolver to turn localhost into egress.
    if (options) options.host = "127.0.0.1";
    else if (typeof args[1] === "string") args[1] = "127.0.0.1";
  }
  return connect.apply(this, args);
};
const denied = () => {
  throw new Error("TOOL_FIXTURE_NETWORK_DENIED");
};
for (const method of ["send", "connect"])
  dgram.Socket.prototype[method] = denied;
for (const target of [
  dns,
  dns.promises,
  dns.Resolver.prototype,
  dns.promises.Resolver.prototype,
]) {
  for (const key of Object.getOwnPropertyNames(target))
    if (/^(?:resolve|reverse)/.test(key) && typeof target[key] === "function")
      target[key] = denied;
}
const lookup = dns.lookup;
dns.lookup = function (host, ...args) {
  if (!["127.0.0.1", "::1", "localhost"].includes(host)) return denied();
  return lookup.call(this, host === "localhost" ? "127.0.0.1" : host, ...args);
};
dns.promises.lookup = async (host, options) => {
  if (!["127.0.0.1", "::1", "localhost"].includes(host)) return denied();
  const item = {
    address: host === "::1" ? "::1" : "127.0.0.1",
    family: host === "::1" ? 6 : 4,
  };
  return options?.all ? [item] : item;
};
syncBuiltinESMExports();
