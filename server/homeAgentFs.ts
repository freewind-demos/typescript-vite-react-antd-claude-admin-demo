import fs from 'node:fs/promises'
import path from 'node:path'

import type { AntdTreeNode } from './claudeFs.js'

const MAX_READ_BYTES = 2 * 1024 * 1024

/** 主目录下常见 Agent / CLI 配置目录（仅作浏览入口，与 ~/.claude 区分处理） */
export const HOME_AGENT_DIR_NAMES = ['.cursor', '.codex', '.gemini', '.config/opencode', '.agents'] as const

export type HomeAgentDirName = (typeof HOME_AGENT_DIR_NAMES)[number]

const ALLOWED = new Set<string>(HOME_AGENT_DIR_NAMES)

function normalizePath(input: string): string {
  return input.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
}

function findAllowedRoot(trimmed: string): HomeAgentDirName | null {
  const norm = normalizePath(trimmed)
  for (const root of [...HOME_AGENT_DIR_NAMES].sort((a, b) => b.length - a.length)) {
    if (norm === root || norm.startsWith(`${root}/`)) {
      return root
    }
  }
  return null
}

function makeCodedError(message: string, code: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string }
  err.code = code
  return err
}

/**
 * `relativePath` 形如 `.cursor/mcp.json`、`.codex/config.toml`；必须在白名单根目录下。
 */
export function joinUnderHomeAgent(relativePath: string, homedir: string): string {
  const trimmed = normalizePath(relativePath)
  if (!trimmed || trimmed.includes('..')) {
    throw makeCodedError('非法相对路径', 'EPOLICY')
  }
  const rootDir = findAllowedRoot(trimmed)
  if (!rootDir) {
    throw makeCodedError('不在允许的 Agent 配置目录内', 'EPOLICY')
  }
  const rest = trimmed === rootDir ? '' : trimmed.slice(rootDir.length + 1)
  if (rest.length === 0) {
    throw makeCodedError('请选择具体文件', 'EPOLICY')
  }
  const base = path.resolve(path.join(homedir, rootDir))
  const full = path.resolve(path.join(base, rest))
  const prefix = base.endsWith(path.sep) ? base : base + path.sep
  if (full !== base && !full.startsWith(prefix)) {
    throw makeCodedError('路径越界', 'EPOLICY')
  }
  return full
}

/** 树占位节点 key，与 `.cursor/foo` 等真实路径不冲突 */
export function homeAgentDirTreeKey(dirName: HomeAgentDirName): string {
  return `__tree_home_agent__${encodeURIComponent(dirName)}__`
}

export async function buildHomeAgentTree(dirName: HomeAgentDirName, homedir: string): Promise<AntdTreeNode[]> {
  const abs = path.join(homedir, dirName)

  async function walk(relUnder: string): Promise<AntdTreeNode[]> {
    const absDir = relUnder.length === 0 ? abs : path.join(abs, relUnder)
    let entries: import('node:fs').Dirent[]
    try {
      entries = await fs.readdir(absDir, { withFileTypes: true })
    } catch {
      return []
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    const out: AntdTreeNode[] = []
    for (const ent of entries) {
      const keySuffix = relUnder.length > 0 ? `${relUnder}/${ent.name}` : ent.name
      const key = `${dirName}/${keySuffix}`
      const absEntry = path.join(absDir, ent.name)
      let st: import('node:fs').Stats
      try {
        st = await fs.stat(absEntry)
      } catch {
        continue
      }
      if (st.isDirectory()) {
        const children = await walk(keySuffix)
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

export async function readHomeAgentFile(
  relativePath: string,
  homedir: string,
): Promise<{ absolutePath: string; content: string; size: number }> {
  const full = joinUnderHomeAgent(relativePath, homedir)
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

export async function writeHomeAgentFile(relativePath: string, homedir: string, content: string): Promise<string> {
  const full = joinUnderHomeAgent(relativePath, homedir)
  await fs.mkdir(path.dirname(full), { recursive: true })
  await fs.writeFile(full, content, 'utf8')
  return full
}

export async function deleteHomeAgentPath(
  relativePath: string,
  homedir: string,
  options: { recursive: boolean },
): Promise<void> {
  const trimmed = normalizePath(relativePath)
  const rootDir = findAllowedRoot(trimmed)
  const rest = rootDir && trimmed !== rootDir ? trimmed.slice(rootDir.length + 1) : ''
  if (!rootDir || !ALLOWED.has(rootDir) || rest.length === 0) {
    const err = new Error('不能删除配置目录根或非法路径')
    ;(err as NodeJS.ErrnoException).code = 'EPOLICY'
    throw err
  }
  const full = joinUnderHomeAgent(relativePath, homedir)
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
