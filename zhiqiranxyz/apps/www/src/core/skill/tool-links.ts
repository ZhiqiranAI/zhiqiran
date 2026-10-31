export function toolLinkOrigin(
  value = import.meta.env.VITE_TOOL_ORIGIN ?? "https://tool.zhiqiran.xyz",
) {
  const u = new URL(value);
  if (
    !["https:", "http:"].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.pathname !== "/" ||
    u.search ||
    u.hash ||
    (u.protocol === "http:" &&
      !["127.0.0.1", "localhost", "[::1]"].includes(u.hostname))
  )
    throw Error("INVALID_TOOL_LINK_ORIGIN");
  return u.origin;
}
