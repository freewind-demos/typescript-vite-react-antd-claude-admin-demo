import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Collapse,
  Form,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Typography,
  message,
} from 'antd'
import { CLAUDE_DOC_LINKS } from '../claudeOfficialDocs'
import { DocLinkBar } from './DocLinkBar'
import { McpSection } from './McpSection'
import {
  BOOLEAN_SCALAR_KEYS,
  NUMBER_SCALAR_KEYS,
  STRING_SCALAR_KEYS,
  normalizeEnv,
  normalizePermissions,
  normalizeStringArray,
  remainingTopKeys,
} from '../settings/claudeSettingsModel'
import { SCALAR_FIELD_META } from '../settings/scalarFieldMeta'

const { Paragraph, Text, Title } = Typography

function LineListEditor({
  label,
  lines,
  onChange,
  placeholder,
}: {
  label: string
  lines: string[]
  onChange: (next: string[]) => void
  placeholder?: string
}) {
  return (
    <Card size="small" title={label} style={{ marginBottom: 12 }}>
      <Space direction="vertical" style={{ width: '100%' }}>
        {lines.map((line, i) => (
          <Space.Compact key={i} style={{ width: '100%' }}>
            <Input
              placeholder={placeholder}
              value={line}
              onChange={(e) => {
                const next = [...lines]
                next[i] = e.target.value
                onChange(next)
              }}
            />
            <Button onClick={() => onChange(lines.filter((_, j) => j !== i))}>删除</Button>
          </Space.Compact>
        ))}
        <Button type="dashed" block onClick={() => onChange([...lines, ''])}>
          添加一行
        </Button>
      </Space>
    </Card>
  )
}

type EnvRow = { key: string; value: string }

type Props = {
  jsonText: string
  parsedOk: boolean
  parsedObj: Record<string, unknown> | null
  updateConfig: (next: Record<string, unknown>) => void
  onOpenAddKey?: () => void
}

export function SettingsVisualEditor({
  jsonText,
  parsedOk,
  parsedObj,
  updateConfig,
  onOpenAddKey,
}: Props) {
  const [permAllow, setPermAllow] = useState<string[]>([])
  const [permDeny, setPermDeny] = useState<string[]>([])
  const [permAsk, setPermAsk] = useState<string[]>([])
  const [envRows, setEnvRows] = useState<EnvRow[]>([])
  const [announceLines, setAnnounceLines] = useState<string[]>([])
  const [hooksText, setHooksText] = useState('')
  const [pluginsText, setPluginsText] = useState('')
  const [otherEdits, setOtherEdits] = useState<Record<string, string>>({})

  const syncFromParsed = useCallback(() => {
    if (!parsedObj) {
      return
    }
    const p = normalizePermissions(parsedObj.permissions)
    setPermAllow(p.allow.length ? p.allow : [''])
    setPermDeny(p.deny.length ? p.deny : [''])
    setPermAsk(p.ask.length ? p.ask : [''])
    const env = normalizeEnv(parsedObj.env)
    const keys = Object.keys(env)
    setEnvRows(
      keys.length > 0 ? keys.map((k) => ({ key: k, value: env[k] ?? '' })) : [{ key: '', value: '' }],
    )
    const ann = normalizeStringArray(parsedObj.companyAnnouncements)
    setAnnounceLines(ann.length > 0 ? ann : [''])
    setHooksText(
      parsedObj.hooks !== undefined ? JSON.stringify(parsedObj.hooks, null, 2) : '{\n  \n}',
    )
    setPluginsText(
      parsedObj.plugins !== undefined ? JSON.stringify(parsedObj.plugins, null, 2) : '[]',
    )
    const other = remainingTopKeys(parsedObj)
    const edits: Record<string, string> = {}
    for (const k of other) {
      edits[k] = JSON.stringify(parsedObj[k], null, 2)
    }
    setOtherEdits(edits)
  }, [parsedObj])

  useEffect(() => {
    syncFromParsed()
  }, [jsonText, syncFromParsed])

  const applyPermissions = useCallback(() => {
    if (!parsedObj) {
      return
    }
    const allow = permAllow.map((s) => s.trim()).filter(Boolean)
    const deny = permDeny.map((s) => s.trim()).filter(Boolean)
    const ask = permAsk.map((s) => s.trim()).filter(Boolean)
    const next = { ...parsedObj }
    if (allow.length === 0 && deny.length === 0 && ask.length === 0) {
      delete next.permissions
    } else {
      next.permissions = { allow, deny, ask }
    }
    updateConfig(next)
    message.success('已写入 permissions。')
  }, [parsedObj, permAllow, permDeny, permAsk, updateConfig])

  const applyEnv = useCallback(() => {
    if (!parsedObj) {
      return
    }
    const env: Record<string, string> = {}
    for (const row of envRows) {
      const k = row.key.trim()
      if (k.length === 0) {
        continue
      }
      env[k] = row.value
    }
    const next = { ...parsedObj }
    if (Object.keys(env).length === 0) {
      delete next.env
    } else {
      next.env = env
    }
    updateConfig(next)
    message.success('已写入 env。')
  }, [parsedObj, envRows, updateConfig])

  const applyAnnouncements = useCallback(() => {
    if (!parsedObj) {
      return
    }
    const list = announceLines.map((s) => s.trim()).filter(Boolean)
    const next = { ...parsedObj }
    if (list.length === 0) {
      delete next.companyAnnouncements
    } else {
      next.companyAnnouncements = list
    }
    updateConfig(next)
    message.success('已写入 companyAnnouncements。')
  }, [parsedObj, announceLines, updateConfig])

  const applyHooks = useCallback(() => {
    if (!parsedObj) {
      return
    }
    const t = hooksText.trim()
    const next = { ...parsedObj }
    if (t.length === 0 || t === '{}' || t === '{\n  \n}') {
      delete next.hooks
      updateConfig(next)
      message.success('已移除 hooks。')
      return
    }
    try {
      next.hooks = JSON.parse(hooksText) as unknown
      updateConfig(next)
      message.success('已写入 hooks。')
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'hooks JSON 无效')
    }
  }, [parsedObj, hooksText, updateConfig])

  const applyPlugins = useCallback(() => {
    if (!parsedObj) {
      return
    }
    const t = pluginsText.trim()
    const next = { ...parsedObj }
    if (t.length === 0 || t === '[]') {
      delete next.plugins
      updateConfig(next)
      message.success('已移除 plugins。')
      return
    }
    try {
      next.plugins = JSON.parse(pluginsText) as unknown
      updateConfig(next)
      message.success('已写入 plugins。')
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'plugins JSON 无效')
    }
  }, [parsedObj, pluginsText, updateConfig])

  const applyOtherKey = useCallback(
    (key: string) => {
      if (!parsedObj) {
        return
      }
      const raw = otherEdits[key]
      if (raw === undefined) {
        return
      }
      let v: unknown
      try {
        v = JSON.parse(raw) as unknown
      } catch (e) {
        message.error(e instanceof Error ? e.message : 'JSON 无效')
        return
      }
      const next = { ...parsedObj, [key]: v }
      updateConfig(next)
      message.success(`已写入「${key}」。`)
    },
    [parsedObj, otherEdits, updateConfig],
  )

  const removeOtherKey = useCallback(
    (key: string) => {
      if (!parsedObj) {
        return
      }
      const next = { ...parsedObj }
      delete next[key]
      updateConfig(next)
      message.success(`已删除「${key}」。`)
    },
    [parsedObj, updateConfig],
  )

  const scalarInitial = useMemo(() => {
    const o: Record<string, string> = {}
    if (!parsedObj) {
      return o
    }
    for (const k of STRING_SCALAR_KEYS) {
      const v = parsedObj[k]
      o[k] = typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v)
    }
    for (const k of BOOLEAN_SCALAR_KEYS) {
      const v = parsedObj[k]
      if (typeof v === 'boolean') {
        o[k] = v ? 'true' : 'false'
      }
    }
    for (const k of NUMBER_SCALAR_KEYS) {
      const v = parsedObj[k]
      if (typeof v === 'number' && Number.isFinite(v)) {
        o[k] = String(v)
      } else {
        o[k] = ''
      }
    }
    return o
  }, [parsedObj, jsonText])

  const applyScalars = useCallback(
    (vals: Record<string, string>) => {
      if (!parsedObj) {
        return
      }
      const next = { ...parsedObj }
      for (const k of STRING_SCALAR_KEYS) {
        const s = (vals[k] ?? '').trim()
        if (s.length === 0) {
          delete next[k]
        } else {
          next[k] = s
        }
      }
      for (const k of BOOLEAN_SCALAR_KEYS) {
        const raw = vals[k]
        const s = raw === undefined || raw === null ? '' : String(raw)
        if (s === '') {
          delete next[k]
        } else {
          next[k] = s === 'true'
        }
      }
      for (const k of NUMBER_SCALAR_KEYS) {
        const raw = vals[k]
        const s = raw === undefined || raw === null ? '' : String(raw).trim()
        if (s.length === 0) {
          delete next[k]
        } else {
          const n = Number(s)
          if (!Number.isFinite(n)) {
            message.error(`${k} 必须是数字`)
            return
          }
          next[k] = n
        }
      }
      updateConfig(next)
      message.success('已写入常用选项。')
    },
    [parsedObj, updateConfig],
  )

  const otherKeyList = parsedObj ? remainingTopKeys(parsedObj) : []

  if (!parsedOk) {
    return (
      <Alert
        type="error"
        showIcon
        message="JSON 无法解析"
        description="请切到「原始 JSON（备用）」修正语法错误，或从「工作台」重新加载文件。"
      />
    )
  }

  if (!parsedObj) {
    return null
  }

  const permissionsCard = (
    <Card title="权限与环境" styles={{ header: { fontSize: 16 } }}>
      <Paragraph type="secondary" style={{ marginBottom: 16 }}>
        <Text code>permissions</Text>（allow / deny / ask）、<Text code>env</Text>、<Text code>companyAnnouncements</Text>。
      </Paragraph>

      <Title level={5} style={{ marginTop: 0 }}>
        permissions
      </Title>
      <Paragraph type="secondary" style={{ marginBottom: 8, fontSize: 12 }}>
        allow / deny / ask 为字符串规则列表；三者全空并保存时会删除整个 <Text code>permissions</Text> 对象。
      </Paragraph>
      <LineListEditor
        label="allow"
        lines={permAllow}
        onChange={setPermAllow}
        placeholder='例如 Bash(npm run test *)'
      />
      <LineListEditor label="deny" lines={permDeny} onChange={setPermDeny} />
      <LineListEditor label="ask" lines={permAsk} onChange={setPermAsk} />
      <Button type="primary" onClick={applyPermissions} style={{ marginTop: 8 }}>
        将以上权限写入配置
      </Button>

      <Title level={5} style={{ marginTop: 24 }}>
        env
      </Title>
      <Paragraph type="secondary" style={{ marginBottom: 8, fontSize: 12 }}>
        键名建议大写+下划线；值为字符串。敏感信息勿入库。
      </Paragraph>
      <Space direction="vertical" style={{ width: '100%' }}>
        {envRows.map((row, i) => (
          <Space.Compact key={i} style={{ width: '100%' }}>
            <Input
              placeholder="变量名"
              value={row.key}
              onChange={(e) => {
                const next = [...envRows]
                next[i] = { ...row, key: e.target.value }
                setEnvRows(next)
              }}
              style={{ width: '38%' }}
            />
            <Input
              placeholder="值"
              value={row.value}
              onChange={(e) => {
                const next = [...envRows]
                next[i] = { ...row, value: e.target.value }
                setEnvRows(next)
              }}
              style={{ width: '50%' }}
            />
            <Button onClick={() => setEnvRows(envRows.filter((_, j) => j !== i))}>删除</Button>
          </Space.Compact>
        ))}
        <Button type="dashed" block onClick={() => setEnvRows([...envRows, { key: '', value: '' }])}>
          添加变量
        </Button>
        <Button type="primary" onClick={applyEnv}>
          将 env 写入配置
        </Button>
      </Space>

      <Title level={5} style={{ marginTop: 24 }}>
        companyAnnouncements
      </Title>
      <Paragraph type="secondary" style={{ marginBottom: 8, fontSize: 12 }}>
        字符串数组；企业公告等场景；个人可留空。
      </Paragraph>
      <LineListEditor label="每一行一条公告" lines={announceLines} onChange={setAnnounceLines} />
      <Button type="primary" style={{ marginTop: 8 }} onClick={applyAnnouncements}>
        将公告列表写入配置
      </Button>
    </Card>
  )

  const hooksPluginsCard = (
    <Card title="Hooks 与插件" styles={{ header: { fontSize: 16 } }}>
      <Paragraph type="secondary" style={{ marginBottom: 16 }}>
        <Text code>hooks</Text> 为生命周期钩子（SessionStart、PreToolUse 等），结构随版本变化，可粘贴官方示例后点「写入 hooks」。
        <Text code>plugins</Text> 为插件 id 列表（JSON 数组）。
      </Paragraph>
      <Title level={5} style={{ marginTop: 0 }}>
        hooks
      </Title>
      <Input.TextArea
        rows={14}
        value={hooksText}
        onChange={(e) => setHooksText(e.target.value)}
        style={{ fontFamily: 'monospace', marginBottom: 8 }}
      />
      <Space wrap>
        <Button type="primary" onClick={applyHooks}>
          写入 hooks
        </Button>
        <Button onClick={() => setHooksText('{\n  \n}')}>清空（保存时删除 hooks 键）</Button>
      </Space>

      <Title level={5} style={{ marginTop: 20 }}>
        plugins
      </Title>
      <Input.TextArea
        rows={8}
        value={pluginsText}
        onChange={(e) => setPluginsText(e.target.value)}
        style={{ fontFamily: 'monospace', marginBottom: 8 }}
      />
      <Button type="primary" onClick={applyPlugins}>
        写入 plugins
      </Button>
    </Card>
  )

  const otherKeysCard = (
    <Card title="其它顶层键" styles={{ header: { fontSize: 16 } }}>
      <Paragraph type="secondary" style={{ marginBottom: 12 }}>
        未被上面各块归类的剩余顶层键；每项为一段原始 JSON，写入后与全局对象合并。
      </Paragraph>
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        {onOpenAddKey ? (
          <Button type="dashed" onClick={onOpenAddKey}>
            新增任意顶层键（JSON）
          </Button>
        ) : null}
        {otherKeyList.length === 0 ? (
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            当前没有未归类的顶层键。
          </Paragraph>
        ) : (
          <Collapse
            items={otherKeyList.map((k) => ({
              key: k,
              label: (
                <Text strong>
                  {k} <Text type="secondary">（原始 JSON）</Text>
                </Text>
              ),
              children: (
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Input.TextArea
                    rows={12}
                    value={otherEdits[k] ?? ''}
                    onChange={(e) => setOtherEdits((prev) => ({ ...prev, [k]: e.target.value }))}
                    style={{ fontFamily: 'monospace' }}
                  />
                  <Space>
                    <Button type="primary" onClick={() => applyOtherKey(k)}>
                      写入配置
                    </Button>
                    <Popconfirm title={`确定删除顶层键「${k}」？`} onConfirm={() => removeOtherKey(k)}>
                      <Button danger>删除此键</Button>
                    </Popconfirm>
                  </Space>
                </Space>
              ),
            }))}
          />
        )}
      </Space>
    </Card>
  )

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <DocLinkBar
        style={{ marginBottom: 4 }}
        items={[
          { href: CLAUDE_DOC_LINKS.settings, label: 'Settings' },
          { href: CLAUDE_DOC_LINKS.permissions, label: '权限' },
          { href: CLAUDE_DOC_LINKS.hooks, label: 'Hooks' },
          { href: CLAUDE_DOC_LINKS.plugins, label: 'Plugins' },
          { href: CLAUDE_DOC_LINKS.mcp, label: 'MCP' },
          { href: CLAUDE_DOC_LINKS.modelConfig, label: '模型配置' },
          { href: CLAUDE_DOC_LINKS.settingsJsonSchema, label: 'settings JSON Schema' },
        ]}
      />
      <Card title="先从这 3 步开始" styles={{ header: { fontSize: 16 } }}>
        <Space direction="vertical" size="small" style={{ width: '100%' }}>
          <Alert
            type="info"
            showIcon
            message="第 1 步：先配权限"
            description="先在「权限与环境」里只写 allow / ask 两类最关键规则。你真正不想默认放行的高风险操作，再放进 ask。"
          />
          <Alert
            type="info"
            showIcon
            message="第 2 步：再接 MCP"
            description="只接 1 个你真的会用的服务，例如文件系统。确认 command / args 能跑，再继续加第二个。"
          />
          <Alert
            type="info"
            showIcon
            message="第 3 步：最后再碰 Hooks / Plugins"
            description="它们更偏进阶自动化。没有明确场景时，先留空，等前两步稳定了再加。"
          />
        </Space>
      </Card>
      {permissionsCard}
      <Card title="常用选项" styles={{ header: { fontSize: 16 } }}>
        <ScalarsForm key={jsonText} initial={scalarInitial} onApply={applyScalars} />
      </Card>
      <Card title="MCP 服务" styles={{ header: { fontSize: 16 } }}>
        <McpSection parsedOk={parsedOk} parsedObj={parsedObj} updateConfig={updateConfig} />
      </Card>
      {hooksPluginsCard}
      {otherKeysCard}
    </Space>
  )
}

type ScalarRow = { key: string; kind: 'string' | 'boolean' | 'number' }

function ScalarsForm({
  initial,
  onApply,
}: {
  initial: Record<string, string>
  onApply: (vals: Record<string, string>) => void
}) {
  const [form] = Form.useForm<Record<string, string>>()
  const rows: ScalarRow[] = [
    ...STRING_SCALAR_KEYS.map((key) => ({ key, kind: 'string' as const })),
    ...BOOLEAN_SCALAR_KEYS.map((key) => ({ key, kind: 'boolean' as const })),
    ...NUMBER_SCALAR_KEYS.map((key) => ({ key, kind: 'number' as const })),
  ]

  return (
    <>
      <Paragraph type="secondary" style={{ marginBottom: 16 }}>
        字符串 / 布尔 / 数字标量，与官方 settings 键名对齐。留空或选「不写此项」表示从 JSON 中删除该键。布尔选 true/false
        会写入布尔类型。表格中「说明」「示例」为只读参考。
      </Paragraph>
      <Form
        form={form}
        layout="vertical"
        initialValues={initial}
        key={JSON.stringify(initial)}
        onFinish={(v) => onApply(v as Record<string, string>)}
      >
        <Table<ScalarRow>
          size="small"
          pagination={false}
          rowKey="key"
          scroll={{ x: 960 }}
          dataSource={rows}
          columns={[
            {
              title: '字段',
              dataIndex: 'key',
              width: 168,
              fixed: 'left',
              render: (k: string) => <Text code>{k}</Text>,
            },
            {
              title: '说明',
              dataIndex: 'key',
              ellipsis: true,
              render: (k: string) => (
                <Text type="secondary" style={{ fontSize: 13 }}>
                  {SCALAR_FIELD_META[k]?.zh ?? '—'}
                </Text>
              ),
            },
            {
              title: '示例',
              dataIndex: 'key',
              width: 220,
              render: (k: string) => (
                <Text code style={{ fontSize: 12, wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
                  {SCALAR_FIELD_META[k]?.example ?? '—'}
                </Text>
              ),
            },
            {
              title: '当前值',
              key: 'value',
              width: 280,
              render: (_: unknown, record) => {
                if (record.kind === 'string') {
                  return (
                    <Form.Item name={record.key} noStyle>
                      <Input placeholder="留空则删除该键" />
                    </Form.Item>
                  )
                }
                if (record.kind === 'boolean') {
                  return (
                    <Form.Item name={record.key} noStyle>
                      <Select
                        allowClear
                        placeholder="不写此项"
                        options={[
                          { value: 'true', label: 'true' },
                          { value: 'false', label: 'false' },
                        ]}
                      />
                    </Form.Item>
                  )
                }
                return (
                  <Form.Item name={record.key} noStyle>
                    <Input placeholder="留空则删除；整数或小数" inputMode="decimal" />
                  </Form.Item>
                )
              },
            },
          ]}
        />
        <Form.Item style={{ marginTop: 16, marginBottom: 0 }}>
          <Button type="primary" htmlType="submit">
            将常用选项写入配置
          </Button>
        </Form.Item>
      </Form>
    </>
  )
}
