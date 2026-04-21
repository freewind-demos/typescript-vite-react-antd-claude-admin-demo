import { isHomeAgentFsTreePath } from './homeAgentPaths'
import { isTreePlaceholderKey } from './tree/apiTreeToDataNodes'
import {
  WORKSPACE_TREE_CLAUDE_DIR_KEY,
  WORKSPACE_TREE_HOME_JSON_KEY,
  WORKSPACE_TREE_ROOT_KEY,
} from './workspaceTreeKeys'

/** 是否可在该树节点下通过 API 在 ~/.claude 内新建子目录/子文件（仅目录节点展示「+」） */
export function canCreateChildInClaudeTree(key: string, isLeaf: boolean | undefined): boolean {
  if (isLeaf === true) {
    return false
  }
  if (
    key === WORKSPACE_TREE_ROOT_KEY ||
    key === WORKSPACE_TREE_HOME_JSON_KEY ||
    key === WORKSPACE_TREE_CLAUDE_DIR_KEY
  ) {
    return false
  }
  if (isTreePlaceholderKey(key)) {
    return false
  }
  if (isHomeAgentFsTreePath(key)) {
    return false
  }
  if (key.startsWith('__tree_home_agent__')) {
    return false
  }
  if (key.startsWith('__')) {
    return false
  }
  return true
}

/**
 * 是否可在树上删除该节点（走 claude-fs 或 home-agent-fs 删除接口）。
 * 禁止：~ 根、.claude.json 占位、.claude 整棵根、占位子节点、主目录 Agent 根占位 key。
 */
export function canDeleteWorkspaceTreeNode(key: string, _isLeaf: boolean | undefined): boolean {
  if (isTreePlaceholderKey(key)) {
    return false
  }
  if (
    key === WORKSPACE_TREE_ROOT_KEY ||
    key === WORKSPACE_TREE_HOME_JSON_KEY ||
    key === WORKSPACE_TREE_CLAUDE_DIR_KEY
  ) {
    return false
  }
  if (key.startsWith('__tree_home_agent__')) {
    return false
  }
  if (key.startsWith('__')) {
    return false
  }
  if (key.includes('..')) {
    return false
  }
  if (isHomeAgentFsTreePath(key)) {
    return true
  }
  return key.length > 0
}

/** 传给 `POST /api/claude-fs/create` 的 `parent`（当前选中的目录在 ~/.claude 下的相对路径） */
export function claudeCreateParentFromTreeKey(dirKey: string): string {
  return dirKey.replace(/^\/+/, '')
}
