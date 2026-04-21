import type { DataNode } from 'antd/es/tree'
import type { ReactNode } from 'react'

import { HANDLED_TIP, workspaceTreeHandledKind } from './workspaceHandledPaths'

export function workspaceTreeTitleForKey(key: string, rawTitle: ReactNode, isLeaf: boolean | undefined): ReactNode {
  const kind = workspaceTreeHandledKind(key, isLeaf)
  if (!kind) {
    return <span className="ws-tree-node ws-tree-node--plain">{rawTitle}</span>
  }
  return (
    <span className="ws-tree-node ws-tree-node--handled" title={HANDLED_TIP[kind]}>
      {rawTitle}
    </span>
  )
}

export function decorateWorkspaceTreeData(nodes: DataNode[]): DataNode[] {
  return nodes.map((n) => {
    const key = String(n.key)
    const ch = n.children?.length ? decorateWorkspaceTreeData(n.children as DataNode[]) : n.children
    const rawTitle = typeof n.title === 'string' ? n.title : key
    return {
      ...n,
      title: workspaceTreeTitleForKey(key, rawTitle, n.isLeaf),
      children: ch,
    }
  })
}
