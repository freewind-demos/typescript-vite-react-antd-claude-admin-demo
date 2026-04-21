export type PresetInfo = {
  id: string
  label: string
  path: string
  exists: boolean
}

export type ReadFileResponse = {
  path: string
  exists: boolean
  content: string
  presetId?: string
}

async function parseJson<T>(r: Response): Promise<T> {
  const text = await r.text()
  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error(`接口返回非 JSON（HTTP ${r.status}）：${text.slice(0, 200)}`)
  }
}

function errMessage(j: unknown, fallback: string): string {
  if (j && typeof j === 'object' && 'error' in j) {
    const o = j as { error?: unknown; path?: unknown }
    const e = o.error
    if (typeof e === 'string' && e.length > 0) {
      if (typeof o.path === 'string' && o.path.length > 0) {
        return `${e}（请求路径：${o.path}）`
      }
      return e
    }
  }
  return fallback
}

export async function fetchPresets(): Promise<PresetInfo[]> {
  const r = await fetch('/api/presets')
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `加载预设失败（${r.status}）`))
  }
  const j = await parseJson<{ presets: PresetInfo[] }>(r)
  return j.presets
}

export async function fetchPreset(id: string): Promise<ReadFileResponse> {
  const r = await fetch(`/api/preset?id=${encodeURIComponent(id)}`)
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取失败（${r.status}）`))
  }
  return parseJson<ReadFileResponse>(r)
}

export async function fetchFileByPath(absPath: string): Promise<ReadFileResponse> {
  const r = await fetch(`/api/file?path=${encodeURIComponent(absPath)}`)
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取失败（${r.status}）`))
  }
  return parseJson<ReadFileResponse>(r)
}

export async function saveFileToServer(absPath: string, content: string): Promise<void> {
  const r = await fetch('/api/file', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: absPath, content }),
  })
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `保存失败（${r.status}）`))
  }
}

export async function checkApiHealth(): Promise<boolean> {
  try {
    const r = await fetch('/api/health', { method: 'GET' })
    if (!r.ok) {
      return false
    }
    const j = await parseJson<{ ok?: boolean }>(r)
    return j.ok === true
  } catch {
    return false
  }
}

export type ClaudeMdItem = {
  name: string
  relativePath: string
  exists: boolean
  /** 后端从 frontmatter 预读的标题 */
  displayName?: string
  /** 后端预读的 description 摘要 */
  descriptionPreview?: string
}

export type MarkdownFileResponse = {
  relativePath: string
  absolutePath: string
  exists: boolean
  content: string
}

export async function fetchSkillsList(): Promise<{ skills: ClaudeMdItem[]; root: string }> {
  const r = await fetch('/api/skills')
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取 Skills 列表失败（${r.status}）`))
  }
  return parseJson<{ skills: ClaudeMdItem[]; root: string }>(r)
}

/** ~/.claude/skills 下完整目录树（与后端 DirTreeNode 一致） */
export type SkillDirTreeNode = {
  title: string
  key: string
  isLeaf?: boolean
  selectable?: boolean
  children?: SkillDirTreeNode[]
}

export async function fetchSkillsFileTree(): Promise<{ tree: SkillDirTreeNode[]; root: string }> {
  const r = await fetch('/api/skills/file-tree')
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取 Skills 目录树失败（${r.status}）`))
  }
  return parseJson<{ tree: SkillDirTreeNode[]; root: string }>(r)
}

export async function fetchAgentsFileTree(): Promise<{ tree: SkillDirTreeNode[]; root: string }> {
  const r = await fetch('/api/agents/file-tree')
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取 Agents 目录树失败（${r.status}）`))
  }
  return parseJson<{ tree: SkillDirTreeNode[]; root: string }>(r)
}

export async function fetchSkillMarkdown(relativePath: string): Promise<MarkdownFileResponse> {
  const r = await fetch(
    `/api/skills/content?relativePath=${encodeURIComponent(relativePath)}`,
  )
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取 Skill 失败（${r.status}）`))
  }
  return parseJson<MarkdownFileResponse>(r)
}

export async function saveSkillMarkdown(relativePath: string, content: string): Promise<void> {
  const r = await fetch('/api/skills/content', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ relativePath, content }),
  })
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `保存 Skill 失败（${r.status}）`))
  }
}

export async function fetchAgentsList(): Promise<{ agents: ClaudeMdItem[]; root: string }> {
  const r = await fetch('/api/agents')
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取 Agents 列表失败（${r.status}）`))
  }
  return parseJson<{ agents: ClaudeMdItem[]; root: string }>(r)
}

export async function fetchAgentMarkdown(relativePath: string): Promise<MarkdownFileResponse> {
  const r = await fetch(
    `/api/agents/content?relativePath=${encodeURIComponent(relativePath)}`,
  )
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取 Agent 失败（${r.status}）`))
  }
  return parseJson<MarkdownFileResponse>(r)
}

export async function saveAgentMarkdown(relativePath: string, content: string): Promise<void> {
  const r = await fetch('/api/agents/content', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ relativePath, content }),
  })
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `保存 Agent 失败（${r.status}）`))
  }
}

/** 与后端 `AntdTreeNode` 对齐，供左侧 ~/.claude 文件树使用 */
export type ClaudeTreeNode = {
  title: string
  key: string
  isLeaf?: boolean
  selectable?: boolean
  children?: ClaudeTreeNode[]
}

export async function fetchClaudeFsTree(): Promise<{ tree: ClaudeTreeNode[]; root: string }> {
  const r = await fetch('/api/claude-fs/tree')
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    const detail = errMessage(j, `读取目录树失败（HTTP ${r.status}）`)
    if (r.status === 404) {
      throw new Error(
        `${detail}。说明：这不是「磁盘上没有 ~/.claude」——而是浏览器没访问到带 claude-fs 接口的 Node 服务。请在本仓库根目录运行 pnpm dev（同时启动 Vite 与 API），不要单独用 pnpm dev:client；改完后刷新页面。`,
      )
    }
    throw new Error(detail)
  }
  return parseJson<{ tree: ClaudeTreeNode[]; root: string }>(r)
}

/** 左侧「~」视图：仅 .claude.json + .claude 子树 */
export async function fetchWorkspaceLeftTree(): Promise<{
  tree: ClaudeTreeNode[]
  home: string
  homeJsonPath: string
  claudeDir: string
}> {
  const r = await fetch('/api/workspace-left-tree')
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取工作区树失败（HTTP ${r.status}）`))
  }
  return parseJson<{ tree: ClaudeTreeNode[]; home: string; homeJsonPath: string; claudeDir: string }>(
    r,
  )
}

export async function readHomeAgentFsFile(
  relativePath: string,
): Promise<{ relativePath: string; absolutePath: string; content: string; size: number }> {
  const r = await fetch(`/api/home-agent-fs/read?relativePath=${encodeURIComponent(relativePath)}`)
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取文件失败（${r.status}）`))
  }
  return parseJson<{ relativePath: string; absolutePath: string; content: string; size: number }>(r)
}

export async function writeHomeAgentFsFile(relativePath: string, content: string): Promise<void> {
  const r = await fetch('/api/home-agent-fs/write', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ relativePath, content }),
  })
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `保存失败（${r.status}）`))
  }
}

export async function deleteHomeAgentFsPath(
  relativePath: string,
  options?: { recursive?: boolean },
): Promise<void> {
  const rec = options?.recursive ? '&recursive=1' : ''
  const r = await fetch(
    `/api/home-agent-fs/delete?relativePath=${encodeURIComponent(relativePath)}${rec}`,
    { method: 'DELETE' },
  )
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `删除失败（${r.status}）`))
  }
}

export async function readClaudeFsFile(
  relativePath: string,
): Promise<{ relativePath: string; absolutePath: string; content: string; size: number }> {
  const r = await fetch(`/api/claude-fs/read?relativePath=${encodeURIComponent(relativePath)}`)
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取文件失败（${r.status}）`))
  }
  return parseJson<{ relativePath: string; absolutePath: string; content: string; size: number }>(
    r,
  )
}

export async function writeClaudeFsFile(relativePath: string, content: string): Promise<void> {
  const r = await fetch('/api/claude-fs/write', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ relativePath, content }),
  })
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `保存失败（${r.status}）`))
  }
}

export async function deleteClaudeFsPath(
  relativePath: string,
  options?: { recursive?: boolean },
): Promise<void> {
  const rec = options?.recursive ? '&recursive=1' : ''
  const r = await fetch(
    `/api/claude-fs/delete?relativePath=${encodeURIComponent(relativePath)}${rec}`,
    { method: 'DELETE' },
  )
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `删除失败（${r.status}）`))
  }
}

export type ClaudeFsChildEntry = { name: string; isDirectory: boolean }

export async function fetchClaudeDirChildren(
  parent: string,
): Promise<{ parent: string; entries: ClaudeFsChildEntry[] }> {
  const r = await fetch(`/api/claude-fs/children?parent=${encodeURIComponent(parent)}`)
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `列出子项失败（${r.status}）`))
  }
  return parseJson<{ parent: string; entries: ClaudeFsChildEntry[] }>(r)
}

export async function createClaudeFsChild(
  parent: string,
  name: string,
  type: 'dir' | 'file',
): Promise<{ ok: boolean; relativePath: string }> {
  const r = await fetch('/api/claude-fs/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ parent, name, type }),
  })
  const j = await parseJson<unknown>(r).catch(() => null)
  if (!r.ok) {
    throw new Error(errMessage(j, `创建失败（${r.status}）`))
  }
  return parseJson<{ ok: boolean; relativePath: string }>(r)
}

export async function fetchClaudeSettingsPlugins(): Promise<{ plugins: unknown }> {
  const r = await fetch('/api/claude-settings-plugins')
  if (!r.ok) {
    const j = await parseJson<unknown>(r).catch(() => null)
    throw new Error(errMessage(j, `读取 plugins 字段失败（${r.status}）`))
  }
  return parseJson<{ plugins: unknown }>(r)
}

export type ClaudeCodeResponse = {
  ok: boolean
  exitCode: number
  stdout: string
  stderr: string
  argvUsed: string[]
}

export async function postClaudeCodeAction(
  body:
    | { action: 'plugin-install'; target: string }
    | { action: 'plugin-list' }
    | { action: 'skill-list' }
    | { action: 'skill-install'; target: string },
): Promise<ClaudeCodeResponse> {
  const r = await fetch('/api/claude-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const j = await parseJson<unknown>(r).catch(() => null)
  if (!r.ok) {
    throw new Error(errMessage(j, `调用失败（${r.status}）`))
  }
  return parseJson<ClaudeCodeResponse>(r)
}
