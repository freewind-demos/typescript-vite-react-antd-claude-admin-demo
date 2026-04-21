import type { DataNode } from 'antd/es/tree'

export function findDataNodeChildren(nodes: DataNode[], key: string): DataNode[] | undefined {
  for (const n of nodes) {
    if (String(n.key) === key) {
      const ch = n.children
      return Array.isArray(ch) && ch.length > 0 ? (ch as DataNode[]) : undefined
    }
    if (n.children?.length) {
      const r = findDataNodeChildren(n.children as DataNode[], key)
      if (r !== undefined) {
        return r
      }
    }
  }
  return undefined
}
