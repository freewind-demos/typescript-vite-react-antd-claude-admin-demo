/**
 * Claude Code / 相关工具官方文档入口（请在 UI 中 target=_blank 打开）。
 * 链接以 code.claude.com 与 schemastore 为准；若上游变更请手动更新。
 */
export type DocLinkItem = { href: string; label: string }

export const CLAUDE_DOC_LINKS = {
  settings: 'https://code.claude.com/docs/en/settings',
  permissions: 'https://code.claude.com/docs/en/permissions',
  hooks: 'https://code.claude.com/docs/en/hooks',
  hooksGuide: 'https://code.claude.com/en/hooks-guide',
  mcp: 'https://code.claude.com/docs/en/mcp',
  plugins: 'https://code.claude.com/en/plugins',
  skills: 'https://code.claude.com/en/skills',
  subagents: 'https://code.claude.com/en/sub-agents',
  modelConfig: 'https://code.claude.com/docs/en/model-config',
  settingsJsonSchema: 'https://json.schemastore.org/claude-code-settings.json',
  memory: 'https://code.claude.com/docs/en/memory',
} as const

/** 目录浏览右侧：根据 ~/.claude 下相对路径（posix、无首尾 /）给出文档链接；无匹配则返回空数组。 */
export function docLinksForClaudeBrowseRel(rel: string): DocLinkItem[] {
  const norm = rel.replace(/\\/g, '/').replace(/^\/+/, '')
  const seg = norm.split('/').filter(Boolean)
  const first = seg[0]?.toLowerCase() ?? ''
  const base = seg[seg.length - 1]?.toLowerCase() ?? ''

  if (seg.length === 0) {
    return [
      { href: CLAUDE_DOC_LINKS.settings, label: 'Settings' },
      { href: CLAUDE_DOC_LINKS.skills, label: 'Skills' },
      { href: CLAUDE_DOC_LINKS.subagents, label: 'Subagents' },
      { href: CLAUDE_DOC_LINKS.plugins, label: 'Plugins' },
      { href: CLAUDE_DOC_LINKS.mcp, label: 'MCP' },
      { href: CLAUDE_DOC_LINKS.hooks, label: 'Hooks' },
    ]
  }

  if (first === 'skills') {
    return [{ href: CLAUDE_DOC_LINKS.skills, label: 'Skills' }]
  }
  if (first === 'agents') {
    return [{ href: CLAUDE_DOC_LINKS.subagents, label: 'Subagents' }]
  }
  if (first === 'plugins') {
    return [
      { href: CLAUDE_DOC_LINKS.plugins, label: 'Plugins' },
      { href: CLAUDE_DOC_LINKS.mcp, label: 'MCP' },
    ]
  }

  if (base === 'settings.json') {
    return [
      { href: CLAUDE_DOC_LINKS.settings, label: 'Settings' },
      { href: CLAUDE_DOC_LINKS.settingsJsonSchema, label: 'JSON Schema' },
    ]
  }
  if (base === 'hooks.json' || first === 'hooks') {
    return [
      { href: CLAUDE_DOC_LINKS.hooks, label: 'Hooks' },
      { href: CLAUDE_DOC_LINKS.hooksGuide, label: 'Hooks 指南' },
    ]
  }
  if (base === 'mcp.json' || base === 'mcp_servers.json' || first === 'mcp') {
    return [{ href: CLAUDE_DOC_LINKS.mcp, label: 'MCP' }]
  }
  if (base === 'claude.md') {
    return [{ href: CLAUDE_DOC_LINKS.memory, label: 'Memory' }]
  }

  return []
}
