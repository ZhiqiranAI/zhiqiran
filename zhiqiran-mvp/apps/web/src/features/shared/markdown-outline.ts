import { marked } from 'marked'

export type MarkdownMindMapNode = {
  id: string
  title: string
  depth: number
  children: MarkdownMindMapNode[]
}

export function extractMarkdownOutline(markdown: string): MarkdownMindMapNode[] {
  const tokens = marked.lexer(markdown)
  const headings = tokens
    .filter((token) => token.type === 'heading')
    .map((token, index) => ({
      id: `md-node-${index + 1}`,
      title: (token as { text: string }).text,
      depth: (token as { depth: number }).depth,
    }))

  if (!headings.length) {
    return []
  }

  const roots: MarkdownMindMapNode[] = []
  const stack: MarkdownMindMapNode[] = []

  for (const heading of headings) {
    const node: MarkdownMindMapNode = {
      id: heading.id,
      title: heading.title,
      depth: heading.depth,
      children: [],
    }

    while (stack.length && stack[stack.length - 1].depth >= node.depth) {
      stack.pop()
    }

    if (!stack.length) {
      roots.push(node)
    } else {
      stack[stack.length - 1].children.push(node)
    }

    stack.push(node)
  }

  return roots
}
