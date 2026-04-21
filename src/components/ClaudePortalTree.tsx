import { useEffect, useState } from 'react'
import { Alert, Spin, Tree, Typography } from 'antd'
import type { DataNode, EventDataNode } from 'antd/es/tree'
import { fetchClaudeFsTree } from '../configApi'
import { apiTreeToDataNodes, isTreePlaceholderKey } from '../tree/apiTreeToDataNodes'
import { decorateWorkspaceTreeData } from '../workspaceTreeVisual'
import './ClaudeFileTreeSider.css'

export type ClaudePortalTreeProps = {
  apiOnline: boolean
  refreshKey: number
  selectedKeys: string[]
  onLoaded?: (nodes: DataNode[]) => void
  onSelectFile: (relativePath: string) => void
  onSelectDir: (relativePath: string) => void
}

export function ClaudePortalTree(props: ClaudePortalTreeProps) {
  const { apiOnline, refreshKey, selectedKeys, onLoaded, onSelectFile, onSelectDir } = props
  const [loading, setLoading] = useState(false)
  const [root, setRoot] = useState<string | null>(null)
  const [treeData, setTreeData] = useState<DataNode[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!apiOnline) {
      setTreeData([])
      setRoot(null)
      setError(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    void (async () => {
      try {
        const { tree, root: r } = await fetchClaudeFsTree()
        if (cancelled) {
          return
        }
        setRoot(r)
        const base = apiTreeToDataNodes(tree)
        const decorated = decorateWorkspaceTreeData(base)
        setTreeData(decorated)
        onLoaded?.(decorated)
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e))
          setTreeData([])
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
  }, [apiOnline, refreshKey, onLoaded])

  if (!apiOnline) {
    return (
      <div style={{ padding: 12 }}>
        <Alert type="warning" showIcon message="API 未连接" description="请运行 pnpm dev。" />
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div
        style={{
          padding: '12px 12px 8px',
          borderBottom: '1px solid #f0f0f0',
          flexShrink: 0,
          overflowX: 'auto',
          maxWidth: '100%',
        }}
      >
        <Typography.Text strong>~/.claude</Typography.Text>
        {root ? (
          <Typography.Paragraph
            type="secondary"
            style={{ marginBottom: 0, marginTop: 4, fontSize: 11, whiteSpace: 'nowrap' }}
            copyable={{ text: root }}
          >
            {root}
          </Typography.Paragraph>
        ) : null}
        <Typography.Paragraph type="secondary" style={{ fontSize: 11, marginBottom: 0, marginTop: 6 }}>
          着色为应用已支持路径；灰色为普通条目（与左侧工作区树一致）。
        </Typography.Paragraph>
      </div>
      <div className="claude-fs-tree-scroll" style={{ padding: 8 }}>
        {error ? (
          <Alert type="error" showIcon message="无法加载文件树" description={error} style={{ marginBottom: 8 }} />
        ) : null}
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <Spin />
          </div>
        ) : error ? null : (
          <>
            {treeData.length === 0 ? (
              <Alert type="info" showIcon message="目录为空" style={{ marginBottom: 8 }} />
            ) : null}
            <Tree
              rootClassName="claude-fs-tree-inner"
              showLine
              blockNode
              treeData={treeData}
              selectedKeys={selectedKeys}
              onSelect={(_keys, info) => {
                if (!info.selected) {
                  return
                }
                const n = info.node as EventDataNode<DataNode>
                const key = String(n.key)
                if (isTreePlaceholderKey(key)) {
                  return
                }
                if (n.isLeaf === true) {
                  onSelectFile(key)
                } else {
                  onSelectDir(key)
                }
              }}
            />
          </>
        )}
      </div>
    </div>
  )
}
