import type { DataNode } from 'antd/es/tree'
import type { Key } from 'react'

import { isTreePlaceholderKey } from './apiTreeToDataNodes'

/**
 * 按节点标题或 key（常为相对路径）做不区分大小写的子串匹配。
 * 命中节点时保留其完整子树；否则仅保留含命中后代的分支。
 */
export function filterPlainTree(nodes: DataNode[], query: string): DataNode[] {
  const ql = query.trim().toLowerCase()
  if (!ql) {
    return nodes
  }

  function matches(n: DataNode): boolean {
    if (isTreePlaceholderKey(String(n.key))) {
      return false
    }
    const title = typeof n.title === 'string' ? n.title : ''
    const key = String(n.key).toLowerCase()
    return title.toLowerCase().includes(ql) || key.includes(ql)
  }

  function visit(n: DataNode): DataNode | null {
    if (matches(n)) {
      return { ...n, children: n.children }
    }
    const raw = (n.children ?? []) as DataNode[]
    const sub = raw.map(visit).filter((x): x is DataNode => x !== null)
    if (sub.length === 0) {
      return null
    }
    return { ...n, children: sub }
  }

  return nodes.map(visit).filter((x): x is DataNode => x !== null)
}

/** 有子节点的 key，用于筛选时自动展开整棵可见子树 */
export function collectExpandableKeys(nodes: DataNode[]): Key[] {
  const out: Key[] = []
  function walk(ns: DataNode[]) {
    for (const n of ns) {
      const ch = n.children as DataNode[] | undefined
      if (ch && ch.length > 0) {
        out.push(n.key as Key)
        walk(ch)
      }
    }
  }
  walk(nodes)
  return out
}
