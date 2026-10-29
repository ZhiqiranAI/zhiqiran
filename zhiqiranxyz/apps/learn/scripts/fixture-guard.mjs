import net from "node:net";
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
  if (
    !pipe &&
    !["127.0.0.1", "::1", "localhost"].includes(host ?? "localhost")
  ) {
    throw new Error("LEARN_FIXTURE_NETWORK_DENIED");
  }
  return connect.apply(this, args);
};
syncBuiltinESMExports();
