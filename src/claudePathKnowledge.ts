/**
 * 用于 ~/.claude 下路径的「重要性」与说明文案（静态知识库，便于一眼识别）。
 * `rel` 为相对 ~/.claude 的路径 posix 风格，如 `settings.json`、`skills/foo`。
 */

export type PathImportance = 'core' | 'useful' | 'noise'

const CORE_NAMES = new Set([
  'settings.json',
  'skills',
  'agents',
  'config.json',
  'CLAUDE.md',
  'claude.json',
])

const USEFUL_NAMES = new Set([
  'debug',
  'projects',
  'rules',
  'hooks.json',
  'mcp.json',
  'mcp_servers.json',
  'todos',
  'history',
  'cache',
  'statsig',
])

export function pathImportance(rel: string): PathImportance {
  const seg = rel.split('/').filter(Boolean)
  const base = (seg[seg.length - 1] ?? rel).toLowerCase()
  const top = (seg[0] ?? '').toLowerCase()
  if (CORE_NAMES.has(base) || CORE_NAMES.has(top)) {
    return 'core'
  }
  if (USEFUL_NAMES.has(base) || USEFUL_NAMES.has(top)) {
    return 'useful'
  }
  if (seg.length === 0) {
    return 'core'
  }
  return 'noise'
}

export function importanceIcon(imp: PathImportance): string {
  if (imp === 'core') {
    return '⭐'
  }
  if (imp === 'useful') {
    return '◇'
  }
  return '·'
}

export function describeClaudePath(rel: string, isDirectory: boolean): { title: string; detail: string } {
  const norm = rel.replace(/\\/g, '/').replace(/^\/+/, '') || '（根）'
  const base = norm.split('/').pop() ?? norm

  const blocks: Record<string, { title: string; file: string; dir: string }> = {
    'settings.json': {
      title: 'settings.json',
      file: 'Claude Code 的主配置文件（JSON）。权限 rules、MCP、hooks、环境变量等通常写在这里；改完后需保存到本机。',
      dir: '',
    },
    skills: {
      title: 'skills/',
      dir: '每个子目录是一个「技能」，内含 SKILL.md（frontmatter + 说明）。Claude Code 会扫描此目录加载技能。',
      file: '',
    },
    agents: {
      title: 'agents/',
      dir: 'Subagent 定义目录，一般为若干 .md 文件，描述子代理行为与触发方式。',
      file: '',
    },
    'config.json': {
      title: 'config.json',
      file: '部分安装或工具链使用的额外 JSON 配置，视你的环境而定。',
      dir: '',
    },
    'CLAUDE.md': {
      title: 'CLAUDE.md',
      file: '项目/全局级给 Claude 的说明文档（Markdown）。',
      dir: '',
    },
  }

  const hit = blocks[base]
  if (hit) {
    return {
      title: hit.title,
      detail: isDirectory ? hit.dir || hit.file : hit.file || hit.dir || '此路径下的文件或子目录。',
    }
  }

  if (isDirectory) {
    return {
      title: `${norm}/`,
      detail: `「${norm}」下的内容。若为工具或插件自动生成，一般无需手动编辑；不确定时勿删。`,
    }
  }

  return {
    title: norm,
    detail: `「${norm}」文件。若为文本配置，可在右侧编辑；二进制请使用外部工具。`,
  }
}

/** 主目录 ~/.claude.json 说明（与 ~/.claude 目录区分） */
export const HOME_CLAUDE_JSON_INTRO = {
  title: '主目录 ~/.claude.json',
  detail:
    '位于用户主目录（与 `.claude` 文件夹同级），部分 Claude 相关工具或旧版客户端会在此存放**全局级 JSON**；' +
    '与 `~/.claude/settings.json`（Claude Code 专用）不是同一文件。若本机不存在该文件，保存即可创建。',
}
