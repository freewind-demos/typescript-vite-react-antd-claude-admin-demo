import { useCallback, useMemo, useState } from 'react'
import { Alert, Button, Form, Input, Modal, Popconfirm, Space, Table, Typography, message } from 'antd'
import { CLAUDE_DOC_LINKS } from '../claudeOfficialDocs'
import { buildMcpRows, rowToMcpServer, type McpRow } from '../mcpUtils'
import { DocLinkBar } from './DocLinkBar'
import { isMcpServers } from '../parseConfig'

const { Text } = Typography

type Props = {
  parsedOk: boolean
  parsedObj: Record<string, unknown> | null
  updateConfig: (next: Record<string, unknown>) => void
}

export function McpSection({ parsedOk, parsedObj, updateConfig }: Props) {
  const [mcpModalOpen, setMcpModalOpen] = useState(false)
  const [editingMcpName, setEditingMcpName] = useState<string | null>(null)
  const [mcpForm] = Form.useForm<{
    name: string
    command: string
    argsText: string
    envText: string
    extraText: string
  }>()

  const mcpRows = useMemo(() => buildMcpRows(parsedObj), [parsedObj])

  const onEnsureMcpServers = useCallback(() => {
    if (!parsedObj) {
      return
    }
    if (parsedObj.mcpServers === undefined) {
      updateConfig({ ...parsedObj, mcpServers: {} })
      message.success('已添加空的 mcpServers。')
    }
  }, [parsedObj, updateConfig])

  const openMcpModal = useCallback(
    (name: string | null, row?: McpRow) => {
      setEditingMcpName(name)
      if (row) {
        mcpForm.setFieldsValue({
          name: row.key,
          command: row.command,
          argsText: row.argsText,
          envText: row.envText,
          extraText: row.extraText,
        })
      } else {
        mcpForm.setFieldsValue({
          name: '',
          command: '',
          argsText: '[]',
          envText: '',
          extraText: '{}',
        })
      }
      setMcpModalOpen(true)
    },
    [mcpForm],
  )

  const onMcpModalOk = useCallback(async () => {
    const r = await mcpForm.validateFields()
    if (!parsedObj) {
      return
    }
    const name = r.name.trim()
    if (name.length === 0) {
      message.error('请填写服务名称。')
      return
    }
    const servers = isMcpServers(parsedObj.mcpServers)
      ? { ...(parsedObj.mcpServers as Record<string, Record<string, unknown>>) }
      : {}
    if (editingMcpName) {
      if (name !== editingMcpName) {
        if (name in servers) {
          message.error('该名称已存在。')
          return
        }
        delete servers[editingMcpName]
      }
    } else if (name in servers) {
      message.error('该名称已存在。')
      return
    }
    servers[name] = rowToMcpServer({
      key: name,
      command: r.command,
      argsText: r.argsText,
      envText: r.envText,
      extraText: r.extraText,
    })
    const next = { ...parsedObj, mcpServers: servers }
    updateConfig(next)
    setMcpModalOpen(false)
    message.success(editingMcpName ? '已更新 MCP 服务。' : '已添加 MCP 服务。')
  }, [editingMcpName, mcpForm, parsedObj, updateConfig])

  const onDeleteMcp = useCallback(
    (name: string) => {
      if (!parsedObj || !isMcpServers(parsedObj.mcpServers)) {
        return
      }
      const servers = { ...(parsedObj.mcpServers as Record<string, unknown>) }
      delete servers[name]
      const next = { ...parsedObj, mcpServers: servers }
      updateConfig(next)
      message.success('已删除 MCP 服务。')
    },
    [parsedObj, updateConfig],
  )

  if (!parsedOk) {
    return <Alert type="warning" message="请先修正 JSON 错误。" />
  }

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        message="关于 MCP 存储位置"
        description="官方文档中，用户级 MCP 也可能写在 ~/.claude.json；本页编辑的是当前 JSON 里的 mcpServers 字段。若你实际使用 .claude.json，请在工作台用「绝对路径」打开该文件。"
      />
      <DocLinkBar
        style={{ marginTop: 4 }}
        items={[
          { href: CLAUDE_DOC_LINKS.mcp, label: 'MCP 文档' },
          { href: CLAUDE_DOC_LINKS.settings, label: 'Settings' },
        ]}
      />
      {parsedObj && parsedObj.mcpServers === undefined ? (
        <Alert
          type="info"
          message="当前配置没有 mcpServers 字段。"
          action={
            <Button size="small" type="primary" onClick={onEnsureMcpServers}>
              添加 mcpServers
            </Button>
          }
        />
      ) : null}
      {parsedObj &&
      parsedObj.mcpServers !== undefined &&
      !isMcpServers(parsedObj.mcpServers) ? (
        <Alert
          type="warning"
          showIcon
          message="mcpServers 类型异常"
          description="期望为对象。请在「完整 JSON」中修正。"
        />
      ) : null}
      {parsedObj && isMcpServers(parsedObj.mcpServers) ? (
        <>
          <Space>
            <Button type="primary" onClick={() => openMcpModal(null)}>
              新增 MCP 服务
            </Button>
          </Space>
          <Table
            size="small"
            rowKey="key"
            pagination={false}
            dataSource={mcpRows}
            columns={[
              { title: '名称', dataIndex: 'key', width: 160 },
              { title: 'command', dataIndex: 'command', ellipsis: true },
              {
                title: 'args',
                dataIndex: 'argsText',
                ellipsis: true,
                render: (t: string) => <Text code>{t}</Text>,
              },
              {
                title: '操作',
                width: 160,
                render: (_, row) => (
                  <Space>
                    <Button size="small" type="link" onClick={() => openMcpModal(row.key, row)}>
                      编辑
                    </Button>
                    <Popconfirm title="确定删除？" onConfirm={() => onDeleteMcp(row.key)}>
                      <Button size="small" type="link" danger>
                        删除
                      </Button>
                    </Popconfirm>
                  </Space>
                ),
              },
            ]}
          />
        </>
      ) : null}
      <Modal
        title={editingMcpName ? '编辑 MCP 服务' : '新增 MCP 服务'}
        open={mcpModalOpen}
        onOk={() => void onMcpModalOk()}
        onCancel={() => setMcpModalOpen(false)}
        destroyOnClose
        width={640}
      >
        <Form form={mcpForm} layout="vertical">
          <Form.Item
            name="name"
            label="服务名称（JSON 中的键）"
            rules={[{ required: true, message: '必填' }]}
            extra={editingMcpName ? '修改名称即重命名该 MCP 条目。' : undefined}
          >
            <Input placeholder="例如 filesystem" />
          </Form.Item>
          <Form.Item name="command" label="command">
            <Input placeholder="可执行文件或命令" />
          </Form.Item>
          <Form.Item name="argsText" label="args（JSON 数组）">
            <Input.TextArea rows={3} placeholder='例如 ["--stdio"]' style={{ fontFamily: 'monospace' }} />
          </Form.Item>
          <Form.Item name="envText" label="env（可选，JSON 对象）">
            <Input.TextArea rows={4} placeholder="{}" style={{ fontFamily: 'monospace' }} />
          </Form.Item>
          <Form.Item name="extraText" label="其它字段（合并进该服务，JSON 对象；如 url 等）">
            <Input.TextArea rows={4} placeholder="{}" style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  )
}
