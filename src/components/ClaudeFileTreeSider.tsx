import { useEffect, useMemo, useState, type Key, type ReactNode, type SVGProps } from 'react'
import { Alert, Button, Form, Input, Modal, Popconfirm, Radio, Spin, Tooltip, Tree, Typography, message } from 'antd'
import type { DataNode, EventDataNode } from 'antd/es/tree'
import { createClaudeFsChild, deleteClaudeFsPath, deleteHomeAgentFsPath, fetchWorkspaceLeftTree } from '../configApi'
import {
  canCreateChildInClaudeTree,
  canDeleteWorkspaceTreeNode,
  claudeCreateParentFromTreeKey,
} from '../claudeTreeCreate'
import { isHomeAgentFsTreePath } from '../homeAgentPaths'
import { WORKSPACE_TREE_CLAUDE_DIR_KEY, WORKSPACE_TREE_ROOT_KEY } from '../workspaceTreeKeys'
import { apiTreeToDataNodes, isTreePlaceholderKey } from '../tree/apiTreeToDataNodes'
import { collectExpandableKeys, filterPlainTree } from '../tree/filterPlainTree'
import { decorateWorkspaceTreeData } from '../workspaceTreeVisual'
import './ClaudeFileTreeSider.css'

const { Paragraph, Text } = Typography

/** 内联「添加」图标，避免依赖 `@ant-design/icons` */
function IconTreeDelete(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  )
}

function IconTreeAdd(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <rect x="3" y="3" width="18" height="18" rx="3" ry="3" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  )
}

export type ClaudeFileTreeSiderProps = {
  apiOnline: boolean
  refreshKey: number
  selectedKey: string | null
  /** 选中文件或目录（目录 isLeaf=false） */
  onTreeSelect: (key: string, isLeaf: boolean) => void
  onWorkspaceMeta?: (m: { home: string; claudeDir: string }) => void
  /** 在 ~/.claude 下新建子目录/文件成功后回调，用于刷新树与右栏 */
  onFsMutate?: () => void
  /** 从树上删除节点成功后，传入被删节点的 tree key（便于父组件关闭已失效的右栏状态） */
  onTreeNodeDeleted?: (deletedKey: string) => void
}

export function ClaudeFileTreeSider(props: ClaudeFileTreeSiderProps) {
  const { apiOnline, refreshKey, selectedKey, onTreeSelect, onWorkspaceMeta, onFsMutate, onTreeNodeDeleted } = props
  const [loading, setLoading] = useState(false)
  const [treeDataPlain, setTreeDataPlain] = useState<DataNode[]>([])
  const [error, setError] = useState<string | null>(null)
  const [filterText, setFilterText] = useState('')
  const [expandedKeys, setExpandedKeys] = useState<Key[]>([
    WORKSPACE_TREE_ROOT_KEY,
    WORKSPACE_TREE_CLAUDE_DIR_KEY,
  ])
  const [createOpen, setCreateOpen] = useState(false)
  const [createUnderKey, setCreateUnderKey] = useState<string | null>(null)
  const [createForm] = Form.useForm<{ name: string; type: 'dir' | 'file' }>()

  useEffect(() => {
    if (!apiOnline) {
      setTreeDataPlain([])
      setError(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    void (async () => {
      try {
        const { tree, home: h, claudeDir } = await fetchWorkspaceLeftTree()
        if (cancelled) {
          return
        }
        onWorkspaceMeta?.({ home: h, claudeDir })
        setTreeDataPlain(apiTreeToDataNodes(tree))
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e))
          setTreeDataPlain([])
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [apiOnline, refreshKey, onWorkspaceMeta])

  const treeDisplayPlain = useMemo(() => {
    const q = filterText.trim()
    if (!q) {
      return treeDataPlain
    }
    return filterPlainTree(treeDataPlain, filterText)
  }, [treeDataPlain, filterText])

  const treeData = useMemo(() => {
    if (treeDisplayPlain.length === 0) {
      return []
    }
    return decorateWorkspaceTreeData(treeDisplayPlain)
  }, [treeDisplayPlain])

  useEffect(() => {
    const q = filterText.trim()
    if (!q) {
      return
    }
    if (treeDisplayPlain.length === 0) {
      setExpandedKeys([])
      return
    }
    setExpandedKeys(collectExpandableKeys(treeDisplayPlain))
  }, [filterText, treeDisplayPlain])

  const openCreateModal = (dirKey: string) => {
    setCreateUnderKey(dirKey)
    createForm.setFieldsValue({ name: '', type: 'dir' })
    setCreateOpen(true)
  }

  const onCreateSubmit = async () => {
    if (!createUnderKey) {
      return
    }
    try {
      const v = await createForm.validateFields()
      const name = v.name.trim()
      if (!name) {
        message.error('请填写名称')
        return
      }
      const parent = claudeCreateParentFromTreeKey(createUnderKey)
      await createClaudeFsChild(parent, name, v.type)
      message.success('已创建')
      setCreateOpen(false)
      setCreateUnderKey(null)
      onFsMutate?.()
    } catch (e: unknown) {
      if (e && typeof e === 'object' && 'errorFields' in e) {
        return
      }
      message.error(e instanceof Error ? e.message : String(e))
    }
  }

  const onConfirmDelete = async (key: string, isLeaf: boolean | undefined) => {
    try {
      if (isHomeAgentFsTreePath(key)) {
        await deleteHomeAgentFsPath(key, { recursive: isLeaf === false })
      } else {
        await deleteClaudeFsPath(key, { recursive: isLeaf === false })
      }
      message.success('已删除')
      onTreeNodeDeleted?.(key)
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    }
  }

  if (!apiOnline) {
    return (
      <div style={{ padding: 12 }}>
        <Alert
          type="warning"
          showIcon
          message="API 未连接"
          description="启动 pnpm dev 后可浏览主目录下的 .claude.json、.claude 及 .cursor、.agents 等常见 Agent 配置目录。"
        />
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minHeight: 0 }}>
      <div
        style={{
          flexShrink: 0,
          display: 'flex',
          gap: 8,
          alignItems: 'center',
          padding: '6px 8px',
          borderBottom: '1px solid #f0f0f0',
        }}
      >
        <Input
          allowClear
          size="small"
          placeholder="筛选（名称或路径）"
          value={filterText}
          onChange={(e) => {
            const next = e.target.value
            if (filterText.trim().length > 0 && next.trim().length === 0) {
              setExpandedKeys([WORKSPACE_TREE_ROOT_KEY, WORKSPACE_TREE_CLAUDE_DIR_KEY])
            }
            setFilterText(next)
          }}
          style={{ flex: 1, minWidth: 0 }}
          aria-label="筛选文件树"
        />
        <Tooltip title="重新从本机 API 拉取目录树">
          <Button type="default" size="small" loading={loading} onClick={() => onFsMutate?.()}>
            刷新
          </Button>
        </Tooltip>
      </div>
      <div className="claude-fs-tree-scroll" style={{ padding: 8, flex: 1, minHeight: 0 }}>
        {error ? (
          <Alert type="error" showIcon message="无法加载文件树" description={error} style={{ marginBottom: 8 }} />
        ) : null}
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <Spin />
          </div>
        ) : error ? null : (
          <>
            {treeDataPlain.length === 0 ? (
              <Alert
                type="info"
                showIcon
                message="暂无树数据"
                description="仅展示 ~/.claude.json 与 ~/.claude；后者为空时仍显示 .claude 文件夹节点。"
                style={{ marginBottom: 8 }}
              />
            ) : null}
            {filterText.trim() && treeDisplayPlain.length === 0 ? (
              <Alert
                type="warning"
                showIcon
                message="无匹配节点"
                description="可尝试更短的关键字，或匹配路径片段（如 skills、settings.json）。"
                style={{ marginBottom: 8 }}
              />
            ) : null}
            {treeData.length > 0 ? (
            <Tree
              rootClassName="claude-fs-tree-inner"
              showLine
              blockNode
              expandedKeys={expandedKeys}
              onExpand={(keys) => setExpandedKeys(keys as Key[])}
              treeData={treeData}
              selectedKeys={selectedKey ? [selectedKey] : []}
              titleRender={(node) => {
                const key = String(node.key)
                if (isTreePlaceholderKey(key)) {
                  return <span className="ws-tree-title-row ws-tree-title-row--placeholder">{node.title as ReactNode}</span>
                }
                const canAdd = canCreateChildInClaudeTree(key, node.isLeaf)
                const addTip = canAdd
                  ? '在此目录下新建子目录或子文件'
                  : '此处不支持新建（仅可在 ~/.claude 内的目录下新建子项）'
                const canDelete = canDeleteWorkspaceTreeNode(key, node.isLeaf)
                const isDir = node.isLeaf === false
                const deleteTitle = isDir ? '确定删除该目录？' : '确定删除该文件？'
                const deleteDesc = isDir
                  ? '将永久删除该目录及其下所有文件与子目录，且不可恢复。'
                  : '删除后不可恢复。'
                return (
                  <span className="ws-tree-title-row">
                    <span className="ws-tree-title-text">{node.title as ReactNode}</span>
                    <span className="ws-tree-actions">
                      {canDelete ? (
                        <Popconfirm
                          title={deleteTitle}
                          description={deleteDesc}
                          okText="删除"
                          cancelText="取消"
                          okButtonProps={{ danger: true }}
                          onConfirm={() => void onConfirmDelete(key, node.isLeaf)}
                          onPopupClick={(e) => e.stopPropagation()}
                        >
                          <Tooltip title={isDir ? '删除该目录（含全部内容）' : '删除该文件'}>
                            <Button
                              type="text"
                              size="small"
                              className="ws-tree-delete-btn"
                              icon={<IconTreeDelete />}
                              aria-label={isDir ? '删除目录' : '删除文件'}
                              onClick={(e) => {
                                e.stopPropagation()
                                e.preventDefault()
                              }}
                            />
                          </Tooltip>
                        </Popconfirm>
                      ) : null}
                      <Tooltip title={addTip}>
                        <Button
                          type="text"
                          size="small"
                          className="ws-tree-add-btn"
                          icon={<IconTreeAdd />}
                          disabled={!canAdd}
                          aria-label={canAdd ? '在此目录下新建' : '新建（不可用）'}
                          onClick={(e) => {
                            e.stopPropagation()
                            e.preventDefault()
                            if (!canAdd) {
                              return
                            }
                            openCreateModal(key)
                          }}
                        />
                      </Tooltip>
                    </span>
                  </span>
                )
              }}
              onSelect={(_keys, info) => {
                if (!info.selected) {
                  return
                }
                const n = info.node as EventDataNode<DataNode>
                const key = String(n.key)
                if (isTreePlaceholderKey(key) || n.selectable === false) {
                  return
                }
                onTreeSelect(key, n.isLeaf === true)
              }}
            />
            ) : null}
            <Modal
              title="新建子项（~/.claude 下）"
              open={createOpen}
              okText="创建"
              onOk={() => void onCreateSubmit()}
              onCancel={() => {
                setCreateOpen(false)
                setCreateUnderKey(null)
              }}
              destroyOnClose
            >
              <Form form={createForm} layout="vertical" style={{ marginTop: 8 }}>
                <Form.Item name="type" label="类型" rules={[{ required: true }]}>
                  <Radio.Group>
                    <Radio value="dir">子目录</Radio>
                    <Radio value="file">子文件</Radio>
                  </Radio.Group>
                </Form.Item>
                <Form.Item
                  name="name"
                  label="名称"
                  rules={[
                    { required: true, message: '必填' },
                    {
                      pattern: /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/,
                      message: '需以字母或数字开头，仅含 . _ -，长度 1–128',
                    },
                  ]}
                >
                  <Input placeholder="例如 my-skill 或 notes.md" autoComplete="off" />
                </Form.Item>
                {createUnderKey ? (
                  <Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 12 }}>
                    父目录（相对 ~/.claude）：{' '}
                    <Text code>{claudeCreateParentFromTreeKey(createUnderKey) || '（根）'}</Text>
                  </Paragraph>
                ) : null}
              </Form>
            </Modal>
          </>
        )}
      </div>
    </div>
  )
}
