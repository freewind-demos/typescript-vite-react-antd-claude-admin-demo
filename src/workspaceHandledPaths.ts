import { findHomeAgentRootForPath, parseHomeAgentRootTreeKey } from './homeAgentPaths'
import { isTreePlaceholderKey } from './tree/apiTreeToDataNodes'
import {
  WORKSPACE_TREE_CLAUDE_DIR_KEY,
  WORKSPACE_TREE_HOME_JSON_KEY,
  WORKSPACE_TREE_ROOT_KEY,
} from './workspaceTreeKeys'

export type WorkspaceHandledKind =
  | 'claude-root'
  | 'visual-settings'
  | 'home-claude-json'
  | 'claude-memory-file'
  | 'claude-hooks-file'
  | 'claude-mcp-file'
  | 'claude-config-file'
  | 'skills-dir'
  | 'agents-dir'
  | 'plugins-dir'
  | 'cursor-root'
  | 'cursor-mcp-file'
  | 'cursor-cli-config-file'
  | 'cursor-rules-dir'
  | 'codex-root'
  | 'codex-config-file'
  | 'gemini-root'
  | 'gemini-settings-file'
  | 'opencode-root'
  | 'opencode-config-file'
  | 'opencode-tui-file'
  | 'opencode-agents-dir'
  | 'opencode-skills-dir'
  | 'opencode-plugins-dir'
  | 'agents-root'
  | 'agents-skills-dir'

function handledClaudeRel(key: string, isLeaf: boolean | undefined): WorkspaceHandledKind | null {
  if (key === WORKSPACE_TREE_HOME_JSON_KEY) {
    return 'home-claude-json'
  }
  if (key === WORKSPACE_TREE_CLAUDE_DIR_KEY) {
    return 'claude-root'
  }
  if (key === 'settings.json' && isLeaf === true) {
    return 'visual-settings'
  }
  if (key === 'CLAUDE.md' && isLeaf === true) {
    return 'claude-memory-file'
  }
  if ((key === 'hooks.json' || key === 'hooks.yaml' || key === 'hooks.yml') && isLeaf === true) {
    return 'claude-hooks-file'
  }
  if ((key === 'mcp.json' || key === 'mcp_servers.json') && isLeaf === true) {
    return 'claude-mcp-file'
  }
  if (key === 'config.json' && isLeaf === true) {
    return 'claude-config-file'
  }
  if (key === 'skills' && isLeaf === false) {
    return 'skills-dir'
  }
  if (key === 'agents' && isLeaf === false) {
    return 'agents-dir'
  }
  if (key === 'plugins' && isLeaf === false) {
    return 'plugins-dir'
  }
  return null
}

function handledHomeAgentKey(key: string, isLeaf: boolean | undefined): WorkspaceHandledKind | null {
  const root = parseHomeAgentRootTreeKey(key)
  if (root) {
    if (root === '.cursor') {
      return 'cursor-root'
    }
    if (root === '.codex') {
      return 'codex-root'
    }
    if (root === '.gemini') {
      return 'gemini-root'
    }
    if (root === '.config/opencode') {
      return 'opencode-root'
    }
    if (root === '.agents') {
      return 'agents-root'
    }
  }

  const relRoot = findHomeAgentRootForPath(key)
  if (!relRoot) {
    return null
  }

  if (isLeaf === true) {
    if (key === '.cursor/mcp.json') {
      return 'cursor-mcp-file'
    }
    if (key === '.cursor/cli-config.json') {
      return 'cursor-cli-config-file'
    }
    if (key === '.codex/config.toml') {
      return 'codex-config-file'
    }
    if (key === '.gemini/settings.json') {
      return 'gemini-settings-file'
    }
    if (key === '.config/opencode/opencode.json') {
      return 'opencode-config-file'
    }
    if (key === '.config/opencode/tui.json') {
      return 'opencode-tui-file'
    }
    return null
  }

  if (key === '.cursor/rules') {
    return 'cursor-rules-dir'
  }
  if (key === '.config/opencode/agents') {
    return 'opencode-agents-dir'
  }
  if (key === '.config/opencode/skills') {
    return 'opencode-skills-dir'
  }
  if (key === '.config/opencode/plugins') {
    return 'opencode-plugins-dir'
  }
  if (key === '.agents/skills') {
    return 'agents-skills-dir'
  }
  return null
}

export function workspaceTreeHandledKind(key: string, isLeaf: boolean | undefined): WorkspaceHandledKind | null {
  if (key === WORKSPACE_TREE_ROOT_KEY || isTreePlaceholderKey(key)) {
    return null
  }
  return handledClaudeRel(key, isLeaf) ?? handledHomeAgentKey(key, isLeaf)
}

export const HANDLED_TIP: Record<WorkspaceHandledKind, string> = {
  'claude-root': '本应用：Claude Code 全局配置总览',
  'visual-settings': '本应用：Claude settings.json 结构化编辑',
  'home-claude-json': '本应用：主目录 ~/.claude.json 专用说明与编辑',
  'claude-memory-file': '本应用：CLAUDE.md 用途说明与模板',
  'claude-hooks-file': '本应用：Hooks 配置说明与模板',
  'claude-mcp-file': '本应用：MCP 配置说明与模板',
  'claude-config-file': '本应用：额外 config.json 说明与模板',
  'skills-dir': '本应用：Skills 专用说明与安装面板',
  'agents-dir': '本应用：Agents 专用说明面板',
  'plugins-dir': '本应用：Plugins 专用说明与安装面板',
  'cursor-root': '本应用：Cursor 配置总览',
  'cursor-mcp-file': '本应用：Cursor MCP 配置说明与模板',
  'cursor-cli-config-file': '本应用：Cursor CLI 配置说明与模板',
  'cursor-rules-dir': '本应用：Cursor Rules 目录说明',
  'codex-root': '本应用：Codex 配置总览',
  'codex-config-file': '本应用：Codex config.toml 说明与模板',
  'gemini-root': '本应用：Gemini CLI 配置总览',
  'gemini-settings-file': '本应用：Gemini settings.json 说明与模板',
  'opencode-root': '本应用：OpenCode 配置总览',
  'opencode-config-file': '本应用：OpenCode opencode.json 说明与模板',
  'opencode-tui-file': '本应用：OpenCode tui.json 说明与模板',
  'opencode-agents-dir': '本应用：OpenCode Agents 目录说明',
  'opencode-skills-dir': '本应用：OpenCode Skills 目录说明',
  'opencode-plugins-dir': '本应用：OpenCode Plugins 目录说明',
  'agents-root': '本应用：共享 .agents 配置总览',
  'agents-skills-dir': '本应用：共享 skills 目录说明',
}
