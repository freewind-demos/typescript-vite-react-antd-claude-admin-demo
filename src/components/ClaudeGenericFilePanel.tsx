import type { SVGProps } from 'react'
import { Button, Card, Popconfirm, Space, Tooltip, Typography } from 'antd'
import { shortTildePath } from '../tildePath'
import { SourceCodeEditor } from './SourceCodeEditor'

/** 内联 SVG，避免依赖 `@ant-design/icons`（部分环境 Vite 解析不到） */
function ToolbarIcon(props: SVGProps<SVGSVGElement>) {
  const { children, ...rest } = props
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  )
}

function IconSave() {
  return (
    <ToolbarIcon>
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </ToolbarIcon>
  )
}

function IconRevert() {
  return (
    <ToolbarIcon>
      <path d="M3 7v6h6" />
      <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
    </ToolbarIcon>
  )
}

function IconDelete() {
  return (
    <ToolbarIcon>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </ToolbarIcon>
  )
}

export type ClaudeGenericFilePanelProps = {
  relativePath: string
  absolutePath: string
  /** 用户主目录；有则顶部展示 `~/.claude/...`，复制仍为绝对路径 */
  homeDir?: string | null
  content: string
  onChangeContent: (next: string) => void
  dirty: boolean
  onSave: () => Promise<void>
  onDelete: () => Promise<void>
  onRevert: () => void
  /** 主目录 ~/.claude.json 等不宜在应用内删除的路径可设为 false */
  allowDelete?: boolean
}

const { Paragraph, Text } = Typography

const iconBtnStyle = { width: 32, height: 32, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' } as const

export function ClaudeGenericFilePanel(props: ClaudeGenericFilePanelProps) {
  const {
    relativePath,
    absolutePath,
    homeDir = null,
    content,
    onChangeContent,
    dirty,
    onSave,
    onDelete,
    onRevert,
    allowDelete = true,
  } = props

  const pathForDisplay = shortTildePath(absolutePath, homeDir ?? null)

  return (
    <div className="app-tab-pane-body">
      <Card size="small" style={{ flexShrink: 0 }} styles={{ body: { paddingBlock: 10 } }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Paragraph
            copyable={{
              text: absolutePath,
              tooltips: ['复制绝对路径', '已复制绝对路径'],
            }}
            style={{ marginBottom: 0, flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <Text code ellipsis={{ tooltip: absolutePath }} style={{ flex: 1, minWidth: 0, fontSize: 13 }}>
              {pathForDisplay}
            </Text>
          </Paragraph>
          <Space size={0} style={{ flexShrink: 0 }}>
            {dirty ? (
              <Tooltip title="保存到本机">
                <Popconfirm
                  title="确定保存到本机？"
                  description="将用当前编辑器中的内容覆盖磁盘上的文件。"
                  okText="保存"
                  cancelText="取消"
                  placement="bottomRight"
                  onConfirm={() => void onSave()}
                >
                  <Button
                    type="text"
                    size="small"
                    icon={<IconSave />}
                    style={iconBtnStyle}
                    aria-label="保存到本机"
                  />
                </Popconfirm>
              </Tooltip>
            ) : (
              <Tooltip title="保存到本机（无修改可保存）">
                <Button
                  type="text"
                  size="small"
                  icon={<IconSave />}
                  disabled
                  style={iconBtnStyle}
                  aria-label="保存到本机"
                />
              </Tooltip>
            )}
            {dirty ? (
              <Tooltip title="放弃修改，恢复为上次保存的内容">
                <Popconfirm
                  title="确定放弃修改？"
                  description="未保存的编辑将丢失，内容会恢复为上次加载时的版本。"
                  okText="放弃"
                  cancelText="取消"
                  okButtonProps={{ danger: true }}
                  placement="bottomRight"
                  onConfirm={onRevert}
                >
                  <Button
                    type="text"
                    size="small"
                    icon={<IconRevert />}
                    style={iconBtnStyle}
                    aria-label="放弃修改"
                  />
                </Popconfirm>
              </Tooltip>
            ) : (
              <Tooltip title="放弃修改（当前无未保存更改）">
                <Button
                  type="text"
                  size="small"
                  icon={<IconRevert />}
                  disabled
                  style={iconBtnStyle}
                  aria-label="放弃修改"
                />
              </Tooltip>
            )}
            {allowDelete ? (
              <Tooltip title="删除文件">
                <Popconfirm
                  title="确定删除此文件？"
                  description="删除后无法撤销。"
                  okText="删除"
                  cancelText="取消"
                  okButtonProps={{ danger: true }}
                  placement="bottomRight"
                  onConfirm={() => void onDelete()}
                >
                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<IconDelete />}
                    style={iconBtnStyle}
                    aria-label="删除文件"
                  />
                </Popconfirm>
              </Tooltip>
            ) : null}
          </Space>
        </div>
      </Card>
      <div style={{ flex: 1, minHeight: 0 }}>
        <SourceCodeEditor
          fileNameOrPath={relativePath}
          value={content}
          onChange={onChangeContent}
          height="100%"
        />
      </div>
    </div>
  )
}
