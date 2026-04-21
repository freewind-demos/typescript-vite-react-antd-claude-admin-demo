import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Col,
  Collapse,
  Descriptions,
  Empty,
  Form,
  Input,
  Modal,
  Row,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Tree,
  Typography,
  message,
} from 'antd'
import type { DataNode, EventDataNode } from 'antd/es/tree'
import {
  fetchAgentMarkdown,
  fetchAgentsFileTree,
  fetchSkillMarkdown,
  fetchSkillsFileTree,
  readClaudeFsFile,
  saveAgentMarkdown,
  saveSkillMarkdown,
  writeClaudeFsFile,
} from '../configApi'
import { buildMarkdownWithFrontMatter, parseFrontMatter } from '../markdown/frontmatter'
import { apiTreeToDataNodes, isTreePlaceholderKey } from '../tree/apiTreeToDataNodes'
import { SourceCodeEditor } from './SourceCodeEditor'

const { Paragraph, Text, Title } = Typography

type Props = {
  apiOnline: boolean
  /** 嵌入主区：只渲染 Skills 或 Agents 工作区（无外层说明与 Tab 切换） */
  embedScope?: 'skills' | 'agents'
}

const CORE_KEYS = new Set(['name', 'description'])

type DetailState = {
  relativePath: string
  absolutePath: string
  exists: boolean
  rawLoaded: string
  attrs: Record<string, string>
  body: string
  advancedYaml: boolean
  rawYamlEdit: string
}

type PlainAssetState = {
  scope: 'skills' | 'agents'
  relUnderScope: string
  absolutePath: string
  content: string
  baseline: string
}

function claudeRelForPlain(scope: 'skills' | 'agents', relUnderScope: string): string {
  return scope === 'skills' ? `skills/${relUnderScope}` : `agents/${relUnderScope}`
}

export function SkillsAgentsPanel({ apiOnline, embedScope }: Props) {
  const [tab, setTab] = useState('skills')
  const [skillRoot, setSkillRoot] = useState('')
  const [agentRoot, setAgentRoot] = useState('')
  const [skillsTreeData, setSkillsTreeData] = useState<DataNode[]>([])
  const [agentsTreeData, setAgentsTreeData] = useState<DataNode[]>([])
  const [treeTick, setTreeTick] = useState(0)
  const [listLoading, setListLoading] = useState(false)

  const [selectedSkillRel, setSelectedSkillRel] = useState<string | null>(null)
  const [selectedAgentRel, setSelectedAgentRel] = useState<string | null>(null)

  const [detail, setDetail] = useState<DetailState | null>(null)
  const [plainAsset, setPlainAsset] = useState<PlainAssetState | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [newSkillName, setNewSkillName] = useState('')
  const [newAgentName, setNewAgentName] = useState('')

  const detailDirty = useMemo(() => {
    if (!detail) {
      return false
    }
    const built =
      detail.advancedYaml
        ? buildMarkdownWithFrontMatter(detail.rawYamlEdit, {}, detail.body)
        : buildMarkdownWithFrontMatter(null, detail.attrs, detail.body)
    return built !== detail.rawLoaded
  }, [detail])

  const plainDirty = useMemo(() => {
    if (!plainAsset) {
      return false
    }
    return plainAsset.content !== plainAsset.baseline
  }, [plainAsset])

  const skillsUnsavedSwitch = useMemo(() => {
    if (tab !== 'skills') {
      return false
    }
    return detailDirty || (plainAsset?.scope === 'skills' && plainDirty)
  }, [tab, detailDirty, plainAsset, plainDirty])

  const agentsUnsavedSwitch = useMemo(() => {
    if (tab !== 'agents') {
      return false
    }
    return detailDirty || (plainAsset?.scope === 'agents' && plainDirty)
  }, [tab, detailDirty, plainAsset, plainDirty])

  const reload = useCallback(async () => {
    if (!apiOnline) {
      return
    }
    setListLoading(true)
    try {
      const [st, at] = await Promise.all([fetchSkillsFileTree(), fetchAgentsFileTree()])
      setSkillRoot(st.root)
      setAgentRoot(at.root)
      setSkillsTreeData(apiTreeToDataNodes(st.tree))
      setAgentsTreeData(apiTreeToDataNodes(at.tree))
      setTreeTick((t) => t + 1)
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    } finally {
      setListLoading(false)
    }
  }, [apiOnline])

  useEffect(() => {
    void reload()
  }, [reload])

  const loadDetail = useCallback(
    async (kind: 'skill' | 'agent', rel: string) => {
      setDetailLoading(true)
      try {
        const r =
          kind === 'skill' ? await fetchSkillMarkdown(rel) : await fetchAgentMarkdown(rel)
        const parsed = parseFrontMatter(r.content)
        const attrs = { ...parsed.data }
        if (!attrs.name) {
          attrs.name = rel.split('/')[0]?.replace(/\.md$/i, '') ?? ''
        }
        setDetail({
          relativePath: rel,
          absolutePath: r.absolutePath,
          exists: r.exists,
          rawLoaded: r.content,
          attrs,
          body: parsed.body,
          advancedYaml: false,
          rawYamlEdit: parsed.rawYaml,
        })
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e))
        setDetail(null)
      } finally {
        setDetailLoading(false)
      }
    },
    [],
  )

  const loadPlainAsset = useCallback(async (scope: 'skills' | 'agents', relUnderScope: string) => {
    setDetailLoading(true)
    try {
      const rel = claudeRelForPlain(scope, relUnderScope)
      const r = await readClaudeFsFile(rel)
      setPlainAsset({
        scope,
        relUnderScope,
        absolutePath: r.absolutePath,
        content: r.content,
        baseline: r.content,
      })
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
      setPlainAsset(null)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const openSkillRel = useCallback(
    (rel: string) => {
      const run = () => {
        setSelectedSkillRel(rel)
        setSelectedAgentRel(null)
        if (rel.toLowerCase().endsWith('.md')) {
          setPlainAsset(null)
          void loadDetail('skill', rel)
        } else {
          setDetail(null)
          void loadPlainAsset('skills', rel)
        }
      }
      if (skillsUnsavedSwitch) {
        Modal.confirm({
          title: '当前内容未保存',
          content: '切换将丢弃未保存修改，是否继续？',
          okText: '放弃并切换',
          cancelText: '取消',
          onOk: run,
        })
        return
      }
      run()
    },
    [loadDetail, loadPlainAsset, skillsUnsavedSwitch],
  )

  const openAgentRel = useCallback(
    (rel: string) => {
      const run = () => {
        setSelectedAgentRel(rel)
        setSelectedSkillRel(null)
        if (rel.toLowerCase().endsWith('.md')) {
          setPlainAsset(null)
          void loadDetail('agent', rel)
        } else {
          setDetail(null)
          void loadPlainAsset('agents', rel)
        }
      }
      if (agentsUnsavedSwitch) {
        Modal.confirm({
          title: '当前内容未保存',
          content: '切换将丢弃未保存修改，是否继续？',
          okText: '放弃并切换',
          cancelText: '取消',
          onOk: run,
        })
        return
      }
      run()
    },
    [loadDetail, loadPlainAsset, agentsUnsavedSwitch],
  )

  const updateAttr = useCallback((key: string, value: string) => {
    setDetail((d) => (d ? { ...d, attrs: { ...d.attrs, [key]: value } } : d))
  }, [])

  const removeAttrKey = useCallback((key: string) => {
    setDetail((d) => {
      if (!d) {
        return d
      }
      const next = { ...d.attrs }
      delete next[key]
      return { ...d, attrs: next }
    })
  }, [])

  const addExtraAttr = useCallback(() => {
    let k = 'customKey'
    setDetail((d) => {
      if (!d) {
        return d
      }
      const attrs = { ...d.attrs }
      while (attrs[k]) {
        k = `${k}_`
      }
      attrs[k] = ''
      return { ...d, attrs }
    })
  }, [])

  const saveDetail = useCallback(async () => {
    if (!detail) {
      return
    }
    const text = detail.advancedYaml
      ? buildMarkdownWithFrontMatter(detail.rawYamlEdit, {}, detail.body)
      : buildMarkdownWithFrontMatter(null, detail.attrs, detail.body)
    try {
      if (tab === 'skills') {
        await saveSkillMarkdown(detail.relativePath, text)
      } else {
        await saveAgentMarkdown(detail.relativePath, text)
      }
      message.success('已保存到本机。')
      setDetail((d) => (d ? { ...d, rawLoaded: text, exists: true } : d))
      void reload()
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    }
  }, [detail, reload, tab])

  const savePlain = useCallback(async () => {
    if (!plainAsset) {
      return
    }
    try {
      const rel = claudeRelForPlain(plainAsset.scope, plainAsset.relUnderScope)
      await writeClaudeFsFile(rel, plainAsset.content)
      setPlainAsset((p) => (p ? { ...p, baseline: p.content } : null))
      message.success('已保存。')
      void reload()
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    }
  }, [plainAsset])

  const discardPlain = useCallback(() => {
    setPlainAsset((p) => (p ? { ...p, content: p.baseline } : null))
    message.info('已恢复为上次加载内容。')
  }, [])

  const discardDetail = useCallback(() => {
    if (!detail) {
      return
    }
    const parsed = parseFrontMatter(detail.rawLoaded)
    const attrs = { ...parsed.data }
    if (!attrs.name) {
      attrs.name = detail.relativePath.split('/')[0]?.replace(/\.md$/i, '') ?? ''
    }
    setDetail({
      ...detail,
      attrs,
      body: parsed.body,
      advancedYaml: false,
      rawYamlEdit: parsed.rawYaml,
    })
    message.info('已恢复为上次加载内容。')
  }, [detail])

  const createSkill = useCallback(async () => {
    const name = newSkillName.trim().replace(/[/\\]/g, '')
    if (!name) {
      message.error('请填写技能目录名。')
      return
    }
    const rel = `${name}/SKILL.md`
    const text = `---\nname: ${name}\ndescription: \n---\n\n## 说明\n\n`
    try {
      await saveSkillMarkdown(rel, text)
      message.success('已创建 SKILL.md。')
      setNewSkillName('')
      await reload()
      setSelectedSkillRel(rel)
      setPlainAsset(null)
      await loadDetail('skill', rel)
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    }
  }, [loadDetail, newSkillName, reload])

  const createAgent = useCallback(async () => {
    let name = newAgentName.trim().replace(/[/\\]/g, '')
    if (!name) {
      message.error('请填写 Agent 文件名。')
      return
    }
    if (!name.toLowerCase().endsWith('.md')) {
      name = `${name}.md`
    }
    const base = name.replace(/\.md$/i, '')
    const text = `---\nname: ${base}\ndescription: \n---\n\n## 说明\n\n`
    try {
      await saveAgentMarkdown(name, text)
      message.success('已创建 Agent 文件。')
      setNewAgentName('')
      await reload()
      setSelectedAgentRel(name)
      setPlainAsset(null)
      await loadDetail('agent', name)
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    }
  }, [loadDetail, newAgentName, reload])

  const extraRows = useMemo(() => {
    if (!detail) {
      return [] as { key: string; value: string; _idx: number }[]
    }
    return Object.entries(detail.attrs)
      .filter(([k]) => !CORE_KEYS.has(k))
      .map(([key, value], idx) => ({ key, value, _idx: idx }))
  }, [detail])

  const skillExpandKeys = useMemo(
    () => skillsTreeData.map((n) => String(n.key)),
    [skillsTreeData],
  )
  const agentExpandKeys = useMemo(
    () => agentsTreeData.map((n) => String(n.key)),
    [agentsTreeData],
  )

  if (!apiOnline) {
    return (
      <Alert
        type="warning"
        showIcon
        message="需要本机 API"
        description="Skills / Agents 从 ~/.claude 目录读取，请先使用 pnpm dev 启动后端。"
      />
    )
  }

  const plainMatchesTab =
    plainAsset &&
    ((tab === 'skills' && plainAsset.scope === 'skills') ||
      (tab === 'agents' && plainAsset.scope === 'agents'))

  const markdownDetailCard =
    detail === null ? null : (
      <Card
        size="small"
        loading={detailLoading}
        title={
          <Space wrap>
            <Title level={5} style={{ margin: 0 }}>
              {detail.attrs.name || detail.relativePath}
            </Title>
            {!detail.exists ? <Tag color="orange">新建未落盘前可编辑后保存</Tag> : null}
            {detailDirty ? <Tag color="blue">未写入磁盘</Tag> : <Tag color="default">与磁盘一致</Tag>}
          </Space>
        }
        extra={
          <Space wrap>
            <Button onClick={discardDetail} disabled={!detailDirty}>
              撤销修改
            </Button>
            <Button type="primary" onClick={() => void saveDetail()} disabled={!detailDirty && detail.exists}>
              保存此 Markdown 到本机
            </Button>
          </Space>
        }
      >
        <Descriptions size="small" column={1} bordered style={{ marginBottom: 16 }}>
          <Descriptions.Item label="相对路径">
            <Text code copyable>
              {detail.relativePath}
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label="绝对路径">
            <Text code copyable>
              {detail.absolutePath}
            </Text>
          </Descriptions.Item>
        </Descriptions>

        <Form layout="vertical" style={{ marginBottom: 12 }}>
          <Form.Item label="name（frontmatter）">
            <Input
              value={detail.attrs.name ?? ''}
              onChange={(e) => updateAttr('name', e.target.value)}
              disabled={detail.advancedYaml}
            />
          </Form.Item>
          <Form.Item label="description（frontmatter，可多行）">
            <Input.TextArea
              rows={4}
              value={detail.attrs.description ?? ''}
              onChange={(e) => updateAttr('description', e.target.value)}
              disabled={detail.advancedYaml}
            />
          </Form.Item>
        </Form>

        <Space style={{ marginBottom: 12 }}>
          <Text type="secondary">高级模式</Text>
          <Switch
            checked={detail.advancedYaml}
            onChange={(checked) => {
              setDetail((d) => {
                if (!d) {
                  return d
                }
                if (checked) {
                  const yaml =
                    d.rawYamlEdit.trim().length > 0
                      ? d.rawYamlEdit
                      : buildYamlFromAttrs(d.attrs)
                  return { ...d, advancedYaml: true, rawYamlEdit: yaml }
                }
                const parsed = parseSimpleAttrsFromYaml(d.rawYamlEdit)
                return { ...d, advancedYaml: false, attrs: { ...d.attrs, ...parsed } }
              })
            }}
          />
          <Text type="secondary">开启后直接编辑 --- 之间的 YAML 文本</Text>
        </Space>

        {detail.advancedYaml ? (
          <div style={{ marginBottom: 16 }}>
            <SourceCodeEditor
              fileNameOrPath="frontmatter.yaml"
              language="yaml"
              value={detail.rawYamlEdit}
              onChange={(v) => setDetail((d) => (d ? { ...d, rawYamlEdit: v } : d))}
              height={280}
            />
          </div>
        ) : (
          <Card size="small" title="其它 frontmatter 键" style={{ marginBottom: 16 }}>
            <Table
              size="small"
              pagination={false}
              rowKey="_idx"
              dataSource={extraRows}
              columns={[
                {
                  title: '键',
                  dataIndex: 'key',
                  width: '28%',
                  render: (k: string) => (
                    <Input
                      value={k}
                      onChange={(e) => {
                        const nk = e.target.value
                        setDetail((d) => {
                          if (!d) {
                            return d
                          }
                          const attrs = { ...d.attrs }
                          const v = attrs[k] ?? ''
                          delete attrs[k]
                          attrs[nk] = v
                          return { ...d, attrs }
                        })
                      }}
                    />
                  ),
                },
                {
                  title: '值',
                  dataIndex: 'value',
                  render: (_value: string, row: { key: string; value: string; _idx: number }) => (
                    <Input
                      value={row.value}
                      onChange={(e) => updateAttr(row.key, e.target.value)}
                    />
                  ),
                },
                {
                  title: '',
                  width: 72,
                  render: (_: unknown, row: { key: string; value: string; _idx: number }) => (
                    <Button type="link" danger size="small" onClick={() => removeAttrKey(row.key)}>
                      删除
                    </Button>
                  ),
                },
              ]}
            />
            <Button type="dashed" size="small" onClick={addExtraAttr} style={{ marginTop: 8 }}>
              添加键值
            </Button>
          </Card>
        )}

        <div style={{ marginBottom: 8 }}>
          <Text strong>正文（Markdown）</Text>
        </div>
        <SourceCodeEditor
          fileNameOrPath={detail.relativePath.endsWith('.md') ? detail.relativePath : 'body.md'}
          language="markdown"
          value={detail.body}
          onChange={(v) => setDetail((d) => (d ? { ...d, body: v } : d))}
          height="min(52vh, 520px)"
        />

        <Collapse
          style={{ marginTop: 16 }}
          defaultActiveKey={[]}
          items={[
            {
              key: 'raw',
              label: '备用：合并后的完整文本（一般不必展开）',
              children: (
                <pre
                  style={{
                    margin: 0,
                    maxHeight: 280,
                    overflow: 'auto',
                    fontSize: 12,
                    background: '#fafafa',
                    padding: 12,
                  }}
                >
                  {detail.advancedYaml
                    ? buildMarkdownWithFrontMatter(detail.rawYamlEdit, {}, detail.body)
                    : buildMarkdownWithFrontMatter(null, detail.attrs, detail.body)}
                </pre>
              ),
            },
          ]}
        />
      </Card>
    )

  const plainEditorCard =
    plainAsset && plainMatchesTab ? (
      <Card
        size="small"
        loading={detailLoading}
        title={
          <Space wrap>
            <Tag>非 SKILL.md / 文本资源</Tag>
            <Title level={5} style={{ margin: 0 }}>
              {plainAsset.relUnderScope}
            </Title>
            {plainDirty ? <Tag color="blue">未保存</Tag> : <Tag>与磁盘一致</Tag>}
          </Space>
        }
        extra={
          <Space wrap>
            <Button onClick={discardPlain} disabled={!plainDirty}>
              撤销修改
            </Button>
            <Button type="primary" disabled={!plainDirty} onClick={() => void savePlain()}>
              保存到本机
            </Button>
          </Space>
        }
      >
        <Descriptions size="small" column={1} bordered style={{ marginBottom: 16 }}>
          <Descriptions.Item label="~/.claude 相对路径">
            <Text code copyable={{ text: claudeRelForPlain(plainAsset.scope, plainAsset.relUnderScope) }}>
              {claudeRelForPlain(plainAsset.scope, plainAsset.relUnderScope)}
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label="绝对路径">
            <Text code copyable={{ text: plainAsset.absolutePath }}>
              {plainAsset.absolutePath}
            </Text>
          </Descriptions.Item>
        </Descriptions>
        <Paragraph type="secondary" style={{ fontSize: 12 }}>
          适用于 .json、.toml、.md、.txt 等文本；二进制或大文件请用外部工具。
        </Paragraph>
        <SourceCodeEditor
          fileNameOrPath={plainAsset.relUnderScope}
          value={plainAsset.content}
          onChange={(v) => setPlainAsset((p) => (p ? { ...p, content: v } : null))}
          height="min(64vh, 600px)"
        />
      </Card>
    ) : null

  const rightPanel =
    plainEditorCard ??
    markdownDetailCard ?? (
      <Card size="small" style={{ minHeight: 420 }}>
        <Empty description="在左侧目录树中点击任意文件：.md 用结构化表单编辑；其它文本文件在此以纯文本打开并保存。" />
      </Card>
    )

  const skillsTab = (
    <Row gutter={16}>
      <Col xs={24} lg={9}>
        <Card
          size="small"
          title="Skills 目录树"
          extra={
            <Button size="small" onClick={() => void reload()} loading={listLoading}>
              刷新
            </Button>
          }
        >
          <Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 8 }} copyable={{ text: skillRoot }}>
            已展开 <Text code>skills/</Text> 下全部子文件（根：{skillRoot || '…'}）
          </Paragraph>
          <Space wrap style={{ marginBottom: 12 }}>
            <Input
              size="small"
              placeholder="新技能目录名"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              style={{ width: 140 }}
            />
            <Button size="small" type="primary" onClick={() => void createSkill()}>
              新建 SKILL
            </Button>
          </Space>
          <div style={{ maxHeight: 560, overflow: 'auto' }}>
            {skillsTreeData.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="skills 下暂无内容" />
            ) : (
              <Tree
                key={`sk-${treeTick}`}
                showLine
                blockNode
                defaultExpandedKeys={skillExpandKeys}
                treeData={skillsTreeData}
                selectedKeys={selectedSkillRel ? [selectedSkillRel] : []}
                onSelect={(_keys, info) => {
                  if (!info.selected) {
                    return
                  }
                  const n = info.node as EventDataNode<DataNode>
                  const key = String(n.key)
                  if (isTreePlaceholderKey(key) || n.selectable === false) {
                    return
                  }
                  if (n.isLeaf !== true) {
                    return
                  }
                  openSkillRel(key)
                }}
              />
            )}
          </div>
        </Card>
      </Col>
      <Col xs={24} lg={15}>
        {rightPanel}
      </Col>
    </Row>
  )

  const agentsTab = (
    <Row gutter={16}>
      <Col xs={24} lg={9}>
        <Card
          size="small"
          title="Agents 目录树"
          extra={
            <Button size="small" onClick={() => void reload()} loading={listLoading}>
              刷新
            </Button>
          }
        >
          <Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 8 }} copyable={{ text: agentRoot }}>
            已展开 <Text code>agents/</Text> 下全部文件（根：{agentRoot || '…'}）
          </Paragraph>
          <Space wrap style={{ marginBottom: 12 }}>
            <Input
              size="small"
              placeholder="新 .md 名"
              value={newAgentName}
              onChange={(e) => setNewAgentName(e.target.value)}
              style={{ width: 140 }}
            />
            <Button size="small" type="primary" onClick={() => void createAgent()}>
              新建
            </Button>
          </Space>
          <div style={{ maxHeight: 560, overflow: 'auto' }}>
            {agentsTreeData.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="agents 下暂无内容" />
            ) : (
              <Tree
                key={`ag-${treeTick}`}
                showLine
                blockNode
                defaultExpandedKeys={agentExpandKeys}
                treeData={agentsTreeData}
                selectedKeys={selectedAgentRel ? [selectedAgentRel] : []}
                onSelect={(_keys, info) => {
                  if (!info.selected) {
                    return
                  }
                  const n = info.node as EventDataNode<DataNode>
                  const key = String(n.key)
                  if (isTreePlaceholderKey(key) || n.selectable === false) {
                    return
                  }
                  if (n.isLeaf !== true) {
                    return
                  }
                  openAgentRel(key)
                }}
              />
            )}
          </div>
        </Card>
      </Col>
      <Col xs={24} lg={15}>
        {rightPanel}
      </Col>
    </Row>
  )

  if (embedScope === 'skills') {
    return <div style={{ width: '100%' }}>{skillsTab}</div>
  }
  if (embedScope === 'agents') {
    return <div style={{ width: '100%' }}>{agentsTab}</div>
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        message="Skills 与 Agents"
        description="左侧为完整目录树（递归列出所有文件）。点击 .md 在右侧用表单编辑；点击其它文本文件则用纯文本保存（走与左侧主文件树相同的写入接口）。"
      />
      <Tabs
        activeKey={tab}
        onChange={(k) => {
          setTab(k)
          setDetail(null)
          setPlainAsset(null)
          queueMicrotask(() => {
            if (k === 'skills' && selectedSkillRel) {
              if (selectedSkillRel.toLowerCase().endsWith('.md')) {
                void loadDetail('skill', selectedSkillRel)
              } else {
                void loadPlainAsset('skills', selectedSkillRel)
              }
            } else if (k === 'agents' && selectedAgentRel) {
              if (selectedAgentRel.toLowerCase().endsWith('.md')) {
                void loadDetail('agent', selectedAgentRel)
              } else {
                void loadPlainAsset('agents', selectedAgentRel)
              }
            }
          })
        }}
        items={[
          { key: 'skills', label: 'Skills', children: skillsTab },
          { key: 'agents', label: 'Agents', children: agentsTab },
        ]}
      />
    </Space>
  )
}

function buildYamlFromAttrs(attrs: Record<string, string>): string {
  return Object.entries(attrs)
    .filter(([, v]) => v.trim().length > 0)
    .map(([k, v]) => `${k}: ${/[\n:#]/.test(v) || v !== v.trim() ? JSON.stringify(v) : v}`)
    .join('\n')
}

function parseSimpleAttrsFromYaml(s: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of s.split('\n')) {
    const t = line.trim()
    if (!t || t.startsWith('#')) {
      continue
    }
    const eq = t.indexOf(':')
    if (eq === -1) {
      continue
    }
    const k = t.slice(0, eq).trim()
    let v = t.slice(eq + 1).trim()
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      try {
        v = JSON.parse(v) as string
      } catch {
        v = v.slice(1, -1)
      }
    }
    if (k) {
      out[k] = v
    }
  }
  return out
}
