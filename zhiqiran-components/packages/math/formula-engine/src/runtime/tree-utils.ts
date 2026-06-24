import type { ExpressionNode } from "../types/public-types";

export function findNodeById(
  root: ExpressionNode,
  nodeId: string,
): ExpressionNode | null {
  if (root.id === nodeId) {
    return root;
  }

  for (const child of root.children ?? []) {
    const found = findNodeById(child, nodeId);
    if (found) {
      return found;
    }
  }

  return null;
}

export function flattenNodes(root: ExpressionNode): ExpressionNode[] {
  const nodes = [root];
  for (const child of root.children ?? []) {
    nodes.push(...flattenNodes(child));
  }
  return nodes;
}
