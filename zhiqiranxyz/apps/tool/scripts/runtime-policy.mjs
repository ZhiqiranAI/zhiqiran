export function assertToolNode(version = process.versions.node) {
  if (version !== '24.22.1') throw Error('TOOL_NODE_VERSION_MISMATCH:' + version);
}
