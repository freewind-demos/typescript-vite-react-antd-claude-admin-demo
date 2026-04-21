import fs from 'node:fs/promises'
import path from 'node:path'

const MAX_READ_BYTES = 2 * 1024 * 1024

export type AntdTreeNode = {
  title: string
  key: string
  isLeaf?: boolean
  /** 目录节点仅展开，不触发选中打开 */
  selectable?: boolean
  children?: AntdTreeNode[]
}

function assertUnderClaudeRoot(absPath: string, claudeDir: string): void {
  const resolved = path.resolve(absPath)
  const base = path.resolve(claudeDir)
  const prefix = base.endsWith(path.sep) ? base : base + path.sep
  if (resolved !== base && !resolved.startsWith(prefix)) {
    const err = new Error('路径必须在 ~/.claude 目录内')
    ;(err as NodeJS.ErrnoException).code = 'EPOLICY'
    throw err
  }
}

export function joinUnderClaude(relativePath: string, claudeDir: string): string {
  const trimmed = relativePath.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!trimmed) {
    const err = new Error('缺少文件相对路径')
    ;(err as NodeJS.ErrnoException).code = 'EPOLICY'
    throw err
  }
  if (trimmed.includes('..') || path.isAbsolute(trimmed)) {
    const err = new Error('非法相对路径')
    ;(err as NodeJS.ErrnoException).code = 'EPOLICY'
    throw err
  }
  const full = path.resolve(path.join(claudeDir, trimmed))
  assertUnderClaudeRoot(full, claudeDir)
  return full
}

export async function buildClaudeTree(claudeDir: string): Promise<AntdTreeNode[]> {
  await fs.mkdir(claudeDir, { recursive: true })

  async function walk(rel: string): Promise<AntdTreeNode[]> {
    const abs = rel.length === 0 ? claudeDir : joinUnderClaude(rel, claudeDir)
    let entries: import('node:fs').Dirent[]
    try {
      entries = await fs.readdir(abs, { withFileTypes: true })
    } catch {
      return []
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    const out: AntdTreeNode[] = []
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
        const node: AntdTreeNode = {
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

export async function readClaudeFile(
  relativePath: string,
  claudeDir: string,
): Promise<{ absolutePath: string; content: string; size: number }> {
  const full = joinUnderClaude(relativePath, claudeDir)
  const st = await fs.stat(full)
  if (st.isDirectory()) {
    const err = new Error('不能读取目录内容，请选择文件')
    ;(err as NodeJS.ErrnoException).code = 'EISDIR'
    throw err
  }
  const buf = await fs.readFile(full)
  if (buf.length > MAX_READ_BYTES) {
    const err = new Error(`文件过大（>${MAX_READ_BYTES} 字节），请用外部编辑器`)
    ;(err as NodeJS.ErrnoException).code = 'EFBIG'
    throw err
  }
  return { absolutePath: full, content: buf.toString('utf8'), size: buf.length }
}

export async function writeClaudeFile(
  relativePath: string,
  claudeDir: string,
  content: string,
): Promise<string> {
  const full = joinUnderClaude(relativePath, claudeDir)
  await fs.mkdir(path.dirname(full), { recursive: true })
  await fs.writeFile(full, content, 'utf8')
  return full
}

/** 列出 ~/.claude 下某目录的直接子项；parentRelative 为空串表示 .claude 根目录 */
export async function listClaudeDirChildren(
  parentRelative: string,
  claudeDir: string,
): Promise<{ name: string; isDirectory: boolean }[]> {
  const trimmed = parentRelative.replace(/\\/g, '/').replace(/^\/+/, '')
  const abs = trimmed.length === 0 ? path.resolve(claudeDir) : joinUnderClaude(trimmed, claudeDir)
  assertUnderClaudeRoot(abs, claudeDir)
  let entries: import('node:fs').Dirent[]
  try {
    entries = await fs.readdir(abs, { withFileTypes: true })
  } catch {
    return []
  }
  entries.sort((a, b) => a.name.localeCompare(b.name))
  return entries.map((e) => ({ name: e.name, isDirectory: e.isDirectory() }))
}

/** 创建子目录（相对 ~/.claude），如 skills/foo */
export async function mkdirClaudeRelative(relativeDir: string, claudeDir: string): Promise<string> {
  const full = joinUnderClaude(relativeDir.replace(/^\/+/, ''), claudeDir)
  await fs.mkdir(full, { recursive: true })
  return full
}

export async function deleteClaudePath(
  relativePath: string,
  claudeDir: string,
  options: { recursive: boolean },
): Promise<void> {
  const trimmed = relativePath.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!trimmed || trimmed === '.') {
    const err = new Error('不能删除 ~/.claude 根目录')
    ;(err as NodeJS.ErrnoException).code = 'EPOLICY'
    throw err
  }
  const full = joinUnderClaude(relativePath, claudeDir)
  const st = await fs.stat(full)
  if (st.isDirectory()) {
    if (options.recursive) {
      await fs.rm(full, { recursive: true, force: true })
    } else {
      await fs.rmdir(full)
    }
    return
  }
  await fs.unlink(full)
}
