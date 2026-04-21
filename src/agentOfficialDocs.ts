import type { DocLinkItem } from './claudeOfficialDocs'

export const AGENT_DOC_LINKS = {
  cursorRules: 'https://docs.cursor.com/context/rules',
  cursorMcp: 'https://docs.cursor.com/context/mcp',
  cursorCliConfig: 'https://docs.cursor.com/cli/reference/configuration',
  codexConfig: 'https://platform.openai.com/docs/codex/config',
  codexAgents: 'https://platform.openai.com/docs/codex/agents',
  geminiConfig: 'https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/configuration.md',
  openCodeConfig: 'https://opencode.ai/docs/config/',
  openCodeAgents: 'https://opencode.ai/docs/agents/',
  openCodeSkills: 'https://opencode.ai/docs/skills/',
  openCodePlugins: 'https://opencode.ai/docs/plugins/',
} as const

export function docsForHomeAgentPath(rel: string, isDirectory: boolean): DocLinkItem[] {
  const norm = rel.replace(/\\/g, '/').replace(/^\/+/, '')

  if (norm === '.cursor' || norm.startsWith('.cursor/')) {
    if (isDirectory && norm === '.cursor') {
      return [
        { href: AGENT_DOC_LINKS.cursorCliConfig, label: 'CLI 配置' },
        { href: AGENT_DOC_LINKS.cursorMcp, label: 'MCP' },
        { href: AGENT_DOC_LINKS.cursorRules, label: 'Rules' },
      ]
    }
    if (norm === '.cursor/mcp.json') {
      return [{ href: AGENT_DOC_LINKS.cursorMcp, label: 'MCP' }]
    }
    if (norm === '.cursor/cli-config.json') {
      return [{ href: AGENT_DOC_LINKS.cursorCliConfig, label: 'CLI 配置' }]
    }
    if (norm === '.cursor/rules' || norm.startsWith('.cursor/rules/')) {
      return [{ href: AGENT_DOC_LINKS.cursorRules, label: 'Rules' }]
    }
  }

  if (norm === '.codex' || norm.startsWith('.codex/')) {
    return [
      { href: AGENT_DOC_LINKS.codexConfig, label: 'Codex 配置' },
      { href: AGENT_DOC_LINKS.codexAgents, label: 'AGENTS.md' },
    ]
  }

  if (norm === '.gemini' || norm.startsWith('.gemini/')) {
    return [{ href: AGENT_DOC_LINKS.geminiConfig, label: 'Gemini CLI 配置' }]
  }

  if (norm === '.config/opencode' || norm.startsWith('.config/opencode/')) {
    const base: DocLinkItem[] = [{ href: AGENT_DOC_LINKS.openCodeConfig, label: 'OpenCode 配置' }]
    if (norm === '.config/opencode/agents' || norm.startsWith('.config/opencode/agents/')) {
      return [{ href: AGENT_DOC_LINKS.openCodeAgents, label: 'Agents' }]
    }
    if (norm === '.config/opencode/skills' || norm.startsWith('.config/opencode/skills/')) {
      return [{ href: AGENT_DOC_LINKS.openCodeSkills, label: 'Skills' }]
    }
    if (norm === '.config/opencode/plugins' || norm.startsWith('.config/opencode/plugins/')) {
      return [{ href: AGENT_DOC_LINKS.openCodePlugins, label: 'Plugins' }]
    }
    return [
      ...base,
      { href: AGENT_DOC_LINKS.openCodeAgents, label: 'Agents' },
      { href: AGENT_DOC_LINKS.openCodeSkills, label: 'Skills' },
      { href: AGENT_DOC_LINKS.openCodePlugins, label: 'Plugins' },
    ]
  }

  if (norm === '.agents' || norm.startsWith('.agents/')) {
    return [{ href: AGENT_DOC_LINKS.openCodeSkills, label: 'OpenCode Skills' }]
  }

  return []
}
