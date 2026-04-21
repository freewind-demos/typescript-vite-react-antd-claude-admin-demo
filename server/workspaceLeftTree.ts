import path from 'node:path'

import type { AntdTreeNode } from './claudeFs.js'
import { buildClaudeTree } from './claudeFs.js'
import {
  HOME_AGENT_DIR_NAMES,
  buildHomeAgentTree,
  homeAgentDirTreeKey,
} from './homeAgentFs.js'

/** 与 `src/workspaceTreeKeys.ts` 保持字符串一致 */
export const WORKSPACE_TREE_HOME_JSON_KEY = '__tree_home_claude_json__'
export const WORKSPACE_TREE_ROOT_KEY = '__tree_workspace_root__'
export const WORKSPACE_TREE_CLAUDE_DIR_KEY = '__tree_dir_claude__'

/**
 * 左侧「用户主目录」视图：.claude.json + .claude（特殊逻辑）+ 其它常见 Agent 目录（仅当普通文件树浏览）。
 */
export async function buildWorkspaceLeftTree(claudeDir: string): Promise<AntdTreeNode[]> {
  const homedir = path.dirname(claudeDir)
  const inner = await buildClaudeTree(claudeDir)
  const homeNode: AntdTreeNode = {
    title: '.claude.json',
    key: WORKSPACE_TREE_HOME_JSON_KEY,
    isLeaf: true,
    selectable: true,
  }
  const claudeNode: AntdTreeNode = {
    title: '.claude',
    key: WORKSPACE_TREE_CLAUDE_DIR_KEY,
    isLeaf: false,
    selectable: true,
    children: inner.length > 0 ? inner : undefined,
  }
  const agentRoots: AntdTreeNode[] = []
  for (const name of HOME_AGENT_DIR_NAMES) {
    const sub = await buildHomeAgentTree(name, homedir)
    agentRoots.push({
      title: name,
      key: homeAgentDirTreeKey(name),
      isLeaf: false,
      selectable: true,
      children: sub.length > 0 ? sub : undefined,
    })
  }
  return [
    {
      title: '~',
      key: WORKSPACE_TREE_ROOT_KEY,
      isLeaf: false,
      selectable: false,
      children: [homeNode, claudeNode, ...agentRoots],
    },
  ]
}
