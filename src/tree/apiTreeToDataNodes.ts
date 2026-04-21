import type { DataNode } from 'antd/es/tree'

/** 与后端树节点（Claude / skills 等）通用的最小形状 */
export type ApiTreeNodeLike = {
  title: string
  key: string
  isLeaf?: boolean
  selectable?: boolean
  children?: ApiTreeNodeLike[]
}

/** 空目录占位子节点 key 前缀；勿当作真实路径打开 */
export const TREE_EMPTY_PLACEHOLDER_PREFIX = '__tree_ph__'

export function isTreePlaceholderKey(key: string): boolean {
  return key.startsWith(TREE_EMPTY_PLACEHOLDER_PREFIX)
}

function emptyDirPlaceholder(parentKey: string): DataNode {
  return {
    key: `${TREE_EMPTY_PLACEHOLDER_PREFIX}${encodeURIComponent(parentKey)}`,
    title: '（空目录）',
    isLeaf: true,
    selectable: false,
  }
}

/**
 * 转为 Ant Design Tree 的 DataNode。
 * 目录一律 `isLeaf: false`；无子项时插入不可选占位子节点，避免 rc-tree 将目录当成叶子从而误触发「打开文件」。
 */
export function apiTreeToDataNodes(nodes: ApiTreeNodeLike[]): DataNode[] {
  return nodes.map((n) => {
    const hasKids = Array.isArray(n.children) && n.children.length > 0
    const explicitlyDir = n.isLeaf === false

    if (explicitlyDir || hasKids) {
      const base: DataNode = {
        title: n.title,
        key: n.key,
        isLeaf: false,
        selectable: n.selectable !== false,
      }
      if (hasKids) {
        return { ...base, children: apiTreeToDataNodes(n.children!) }
      }
      return { ...base, children: [emptyDirPlaceholder(String(n.key))] }
    }

    return {
      title: n.title,
      key: n.key,
      isLeaf: true,
      selectable: n.selectable !== false,
    }
  })
}
