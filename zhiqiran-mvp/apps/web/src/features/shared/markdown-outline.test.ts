import { describe, expect, it } from 'vitest'
import { extractMarkdownOutline } from './markdown-outline'

describe('markdown outline parser', () => {
  it('preserves markdown heading hierarchy', () => {
    const nodes = extractMarkdownOutline(`# 总纲

## 第一部分

### 细节 A

## 第二部分

### 细节 B

#### 进一步说明`)

    expect(nodes).toHaveLength(1)
    expect(nodes[0]?.title).toBe('总纲')
    expect(nodes[0]?.children.map((child) => child.title)).toEqual(['第一部分', '第二部分'])
    expect(nodes[0]?.children[0]?.children[0]?.title).toBe('细节 A')
    expect(nodes[0]?.children[1]?.children[0]?.children[0]?.title).toBe('进一步说明')
  })
})
