/**
 * 左侧树里允许浏览的「非 Claude」Agent 全局配置根目录。
 * 与 `server/homeAgentFs.ts` 保持一致。
 */
export const HOME_AGENT_ROOTS = ['.cursor', '.codex', '.gemini', '.config/opencode', '.agents'] as const

const HOME_AGENT_TREE_KEY_RE = /^__tree_home_agent__(.+)__$/

export type HomeAgentRoot = (typeof HOME_AGENT_ROOTS)[number]

function normalizePath(input: string): string {
  return input.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
}

export function findHomeAgentRootForPath(pathLike: string): HomeAgentRoot | null {
  const norm = normalizePath(pathLike)
  for (const root of [...HOME_AGENT_ROOTS].sort((a, b) => b.length - a.length)) {
    if (norm === root || norm.startsWith(`${root}/`)) {
      return root
    }
  }
  return null
}

/**
 * 左侧树中「非 Claude」Agent 目录下文件/目录的 key，
 * 例如 `.cursor/mcp.json`、`.config/opencode/agents`。
 */
export function isHomeAgentFsTreePath(key: string): boolean {
  return findHomeAgentRootForPath(key) !== null
}

export function parseHomeAgentRootTreeKey(key: string): HomeAgentRoot | null {
  const m = key.match(HOME_AGENT_TREE_KEY_RE)
  if (!m) {
    return null
  }
  const decoded = decodeURIComponent(m[1] ?? '')
  return findHomeAgentRootForPath(decoded) === decoded ? (decoded as HomeAgentRoot) : null
}

export function homeAgentDisplayPath(rel: string): string {
  return `~/${normalizePath(rel)}`
}
