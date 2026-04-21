import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Input,
  List,
  Space,
  Spin,
  Typography,
  message,
} from 'antd'
import {
  fetchClaudeDirChildren,
  fetchClaudeSettingsPlugins,
  postClaudeCodeAction,
  type ClaudeCodeResponse,
} from '../configApi'
import { CLAUDE_DOC_LINKS, type DocLinkItem } from '../claudeOfficialDocs'
import { DocLinkBar } from './DocLinkBar'

const { Paragraph, Text, Title } = Typography

function guideDocLinks(kind: SpecialDirKind): DocLinkItem[] {
  if (kind === 'skills') {
    return [
      { href: CLAUDE_DOC_LINKS.skills, label: 'Skills' },
      { href: CLAUDE_DOC_LINKS.modelConfig, label: '模型与配置' },
    ]
  }
  if (kind === 'agents') {
    return [{ href: CLAUDE_DOC_LINKS.subagents, label: 'Subagents' }]
  }
  return [
    { href: CLAUDE_DOC_LINKS.plugins, label: 'Plugins' },
    { href: CLAUDE_DOC_LINKS.mcp, label: 'MCP' },
  ]
}

export type SpecialDirKind = 'skills' | 'agents' | 'plugins'

export type SpecialDirGuidePanelProps = {
  kind: SpecialDirKind
  apiOnline: boolean
  /** 与左侧树刷新联动：创建/安装后父组件递增以重新拉子项列表 */
  refreshToken: number
  onFsChange?: () => void
}

const DIR_PARENT: Record<SpecialDirKind, string> = {
  skills: 'skills',
  agents: 'agents',
  plugins: 'plugins',
}

const GUIDE: Record<
  SpecialDirKind,
  { title: string; intro: string[]; files: string[]; rules: string[] }
> = {
  skills: {
    title: '~/.claude/skills',
    intro: [
      '该目录供 Claude Code 读取「技能（Skill）」：把可复用的工作流、约束或工具说明写成 Markdown，供对话时按需加载。',
      '与左侧文件树同源；点具体文件时在右侧可先看「说明」，再切到「文件 / 模板」编辑。',
    ],
    files: [
      '常见结构：每个技能一个子文件夹，其中必有 `SKILL.md`（文件名大小写需与工具约定一致）。',
      '可在技能目录下放脚本、参考文档等，相对路径引用即可。',
    ],
    rules: [
      '建议在 `SKILL.md` 顶部使用 YAML frontmatter，至少包含 `name` 与 `description`，便于列表与检索。',
      '命名尽量使用小写字母、数字与连字符；避免空格与特殊符号，以免跨平台路径问题。',
    ],
  },
  agents: {
    title: '~/.claude/agents',
    intro: [
      '该目录存放 Agent 定义（通常为若干 `.md` 文件），用于描述角色、行为边界或子任务分工。',
    ],
    files: ['每个 Agent 一般对应一个 `*.md` 文件，也可用子目录组织（视你的工具链而定）。'],
    rules: [
      '与 Skills 类似，推荐 frontmatter 中写清 `name` / `description`。',
      '内容以可执行的说明为主：触发条件、输入输出、禁止事项等。',
    ],
  },
  plugins: {
    title: '~/.claude/plugins',
    intro: [
      '若存在该目录，可用于存放与 Claude Code 插件相关的本地文件或包展开内容（具体以官方 CLI 行为为准）。',
      '市场/远程插件的安装与枚举通常由 `claude` CLI 完成；本页通过后端代执行白名单子命令。',
    ],
    files: ['本地插件目录、下载的包、或工具生成的配置片段等。'],
    rules: [
      '安装源请使用 https URL 或 npm 包名；后端会拒绝不明格式以减小命令注入风险。',
      '`settings.json` 中的 `plugins` 字段可登记市场插件，下方会尝试展示当前文件中的该字段。',
    ],
  },
}

function CliResultBlock(props: { loading: boolean; last: ClaudeCodeResponse | null; error: string | null }) {
  const { loading, last, error } = props
  if (loading) {
    return (
      <div style={{ padding: 16, textAlign: 'center' }}>
        <Spin tip="正在执行本机 Claude CLI…" />
      </div>
    )
  }
  if (error) {
    return <Alert type="error" showIcon message={error} style={{ marginTop: 8 }} />
  }
  if (!last) {
    return <Text type="secondary">尚无输出，可点击上方按钮执行一次。</Text>
  }
  return (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <Text type="secondary" code style={{ fontSize: 12 }}>
        {last.argvUsed.join(' ')}
      </Text>
      <Text type={last.ok ? 'success' : 'danger'}>退出码 {last.exitCode}</Text>
      {last.stdout ? (
        <pre style={{ margin: 0, maxHeight: 220, overflow: 'auto', fontSize: 12, background: '#fafafa', padding: 8 }}>
          {last.stdout}
        </pre>
      ) : null}
      {last.stderr ? (
        <pre style={{ margin: 0, maxHeight: 120, overflow: 'auto', fontSize: 12, background: '#fff2f0', padding: 8 }}>
          {last.stderr}
        </pre>
      ) : null}
    </Space>
  )
}

export function SpecialDirGuidePanel(props: SpecialDirGuidePanelProps) {
  const { kind, apiOnline, refreshToken, onFsChange } = props
  const g = GUIDE[kind]
  const parent = DIR_PARENT[kind]

  const [entries, setEntries] = useState<{ name: string; isDirectory: boolean }[]>([])
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState<string | null>(null)

  const [settingsPlugins, setSettingsPlugins] = useState<unknown>(null)
  const [pluginsMetaLoading, setPluginsMetaLoading] = useState(false)

  const [installTarget, setInstallTarget] = useState('')
  const [cliLoading, setCliLoading] = useState(false)
  const [cliError, setCliError] = useState<string | null>(null)
  const [cliLast, setCliLast] = useState<ClaudeCodeResponse | null>(null)

  const loadChildren = useCallback(async () => {
    if (!apiOnline) {
      setEntries([])
      return
    }
    setListLoading(true)
    setListError(null)
    try {
      const r = await fetchClaudeDirChildren(parent)
      setEntries(r.entries)
    } catch (e) {
      setListError(e instanceof Error ? e.message : String(e))
      setEntries([])
    } finally {
      setListLoading(false)
    }
  }, [apiOnline, parent])

  useEffect(() => {
    void loadChildren()
  }, [loadChildren, refreshToken])

  useEffect(() => {
    if (kind !== 'plugins' || !apiOnline) {
      setSettingsPlugins(null)
      return
    }
    let cancelled = false
    setPluginsMetaLoading(true)
    void (async () => {
      try {
        const r = await fetchClaudeSettingsPlugins()
        if (!cancelled) {
          setSettingsPlugins(r.plugins)
        }
      } catch {
        if (!cancelled) {
          setSettingsPlugins(null)
        }
      } finally {
        if (!cancelled) {
          setPluginsMetaLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [kind, apiOnline, refreshToken])

  const runCli = async (fn: () => Promise<ClaudeCodeResponse>) => {
    if (!apiOnline) {
      message.warning('请先连接本机 API（pnpm dev）。')
      return
    }
    setCliLoading(true)
    setCliError(null)
    try {
      const r = await fn()
      setCliLast(r)
      if (r.ok) {
        message.success('命令已结束')
        onFsChange?.()
      } else {
        message.warning(`命令结束但退出码为 ${r.exitCode}`)
        onFsChange?.()
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setCliError(msg)
      message.error(msg)
    } finally {
      setCliLoading(false)
    }
  }

  const onInstall = () => {
    const t = installTarget.trim()
    if (!t) {
      message.error('请填写安装源（https URL 或 npm 包名）。')
      return
    }
    if (kind === 'plugins') {
      void runCli(() => postClaudeCodeAction({ action: 'plugin-install', target: t }))
    } else {
      void runCli(() => postClaudeCodeAction({ action: 'skill-install', target: t }))
    }
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%', maxWidth: 920 }}>
      {!apiOnline ? (
        <Alert type="warning" showIcon message="API 未连接" description="请在本仓库根目录运行 pnpm dev。" />
      ) : null}

      <div>
        <Title level={4} style={{ marginTop: 0 }}>
          {g.title}
        </Title>
        {g.intro.map((line, i) => (
          <Paragraph key={`intro-${i}`} style={{ marginBottom: 8 }}>
            {line}
          </Paragraph>
        ))}
        <DocLinkBar style={{ marginBottom: 12 }} items={guideDocLinks(kind)} />
        <Title level={5}>通常放什么</Title>
        <ul style={{ marginTop: 0 }}>
          {g.files.map((line, i) => (
            <li key={`file-${i}`}>
              <Text>{line}</Text>
            </li>
          ))}
        </ul>
        <Title level={5}>约定与注意</Title>
        <ul style={{ marginTop: 0 }}>
          {g.rules.map((line, i) => (
            <li key={`rule-${i}`}>
              <Text>{line}</Text>
            </li>
          ))}
        </ul>
      </div>

      <Card size="small" title="当前目录下的条目">
        <Space style={{ marginBottom: 8 }}>
          <Button size="small" disabled={!apiOnline || listLoading} onClick={() => void loadChildren()}>
            刷新列表
          </Button>
        </Space>
        {listError ? <Alert type="error" showIcon message={listError} style={{ marginBottom: 8 }} /> : null}
        {listLoading ? (
          <Spin />
        ) : (
          <List
            size="small"
            bordered
            dataSource={entries}
            locale={{ emptyText: '（空目录或尚未创建）' }}
            renderItem={(it) => (
              <List.Item>
                <Text code>{it.name}</Text>
                <Text type="secondary">{it.isDirectory ? '　目录' : '　文件'}</Text>
              </List.Item>
            )}
          />
        )}
      </Card>

      {kind === 'agents' ? (
        <Alert
          type="info"
          showIcon
          message="关于安装"
          description="Agent 一般以本地 Markdown 维护即可。需要扩展能力时，可使用左侧目录行尾的「+」新建子文件或子目录；安装市场能力请使用 Plugins / Skills 对应流程。"
        />
      ) : (
        <Card
          size="small"
          title={kind === 'plugins' ? '安装插件（后端执行 Claude CLI）' : '安装技能（后端执行 Claude CLI）'}
        >
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            <Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 12 }}>
              后端会依次尝试本机 <Text code>claude</Text> 与{' '}
              <Text code>npx -y @anthropic-ai/claude-code</Text>；子命令已白名单，安装源格式不符将被拒绝。
            </Paragraph>
            <Space.Compact style={{ width: '100%', maxWidth: 640 }}>
              <Input
                placeholder="https://… 或 npm 包名（如 @scope/pkg）"
                value={installTarget}
                onChange={(e) => setInstallTarget(e.target.value)}
                disabled={!apiOnline || cliLoading}
              />
              <Button type="primary" disabled={!apiOnline || cliLoading} onClick={() => void onInstall()}>
                安装
              </Button>
            </Space.Compact>
            <Space wrap>
              <Button
                disabled={!apiOnline || cliLoading}
                onClick={() =>
                  void runCli(() =>
                    kind === 'plugins'
                      ? postClaudeCodeAction({ action: 'plugin-list' })
                      : postClaudeCodeAction({ action: 'skill-list' }),
                  )
                }
              >
                {kind === 'plugins' ? 'CLI：plugin list' : 'CLI：skill list'}
              </Button>
            </Space>
            <CliResultBlock loading={cliLoading} last={cliLast} error={cliError} />
          </Space>
        </Card>
      )}

      {kind === 'plugins' ? (
        <Card size="small" title="settings.json 中的 plugins 字段（只读）">
          {pluginsMetaLoading ? <Spin size="small" /> : null}
          <pre
            style={{
              marginTop: 8,
              marginBottom: 0,
              maxHeight: 240,
              overflow: 'auto',
              fontSize: 12,
              background: '#fafafa',
              padding: 8,
            }}
          >
            {settingsPlugins === null || settingsPlugins === undefined
              ? '（无法读取或未设置）'
              : JSON.stringify(settingsPlugins, null, 2)}
          </pre>
        </Card>
      ) : null}
    </Space>
  )
}
