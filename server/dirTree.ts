import fs from 'node:fs/promises'
import path from 'node:path'

/** 与前端 Ant Design Tree 对齐 */
export type DirTreeNode = {
  title: string
  key: string
  isLeaf?: boolean
  selectable?: boolean
  children?: DirTreeNode[]
}

/**
 * 递归列出 rootDir 下文件与子目录；key 为相对 rootDir 的 posix 路径（如 a/b/c.md）。
 * 目录节点 selectable: false，仅用于展开。
 */
export async function buildFileTreeUnder(rootDir: string): Promise<DirTreeNode[]> {
  await fs.mkdir(rootDir, { recursive: true })

  async function walk(rel: string): Promise<DirTreeNode[]> {
    const abs = rel.length === 0 ? rootDir : path.join(rootDir, ...rel.split('/').filter(Boolean))
    let entries: import('node:fs').Dirent[]
    try {
      entries = await fs.readdir(abs, { withFileTypes: true })
    } catch {
      return []
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    const out: DirTreeNode[] = []
    for (const ent of entries) {
      const key = rel.length > 0 ? `${rel}/${ent.name}` : ent.name
      const absEntry = path.join(abs, ent.name)
      let st: import('node:fs').Stats
      try {
        st = await fs.stat(absEntry)
      } catch {
        continue
      }
      if (st.isDirectory()) {
        const children = await walk(key)
        const node: DirTreeNode = {
          title: ent.name,
          key,
          isLeaf: false,
          selectable: true,
        }
        if (children.length > 0) {
          node.children = children
        }
        out.push(node)
      } else {
        out.push({ title: ent.name, key, isLeaf: true, selectable: true })
      }
    }
    return out
  }

  return walk('')
}
