import { useEffect, useMemo, useState } from 'react'
import { Alert, Card, Space, Typography } from 'antd'
import { AGENT_DOC_LINKS } from '../agentOfficialDocs'
import { CLAUDE_DOC_LINKS, type DocLinkItem } from '../claudeOfficialDocs'
import { DocLinkBar } from './DocLinkBar'
import { SourceCodeEditor } from './SourceCodeEditor'

const { Paragraph, Text, Title } = Typography

export type FileSampleVariant =
  | 'settings'
  | 'home-claude-json'
  | 'claude-memory'
  | 'claude-hooks'
  | 'claude-mcp'
  | 'claude-config'
  | 'cursor-mcp'
  | 'cursor-cli-config'
  | 'codex-config'
  | 'gemini-settings'
  | 'opencode-config'
  | 'opencode-tui'
  | 'generic-json'
  | 'generic-text'

export type FileSamplePanelProps = {
  variant: FileSampleVariant
  fileLabel: string
}

type SampleSpec = {
  title: string
  intro: string
  steps: string[]
  pitfalls: string[]
  starter: string
  docs: DocLinkItem[]
}

const SAMPLE_SPEC: Record<FileSampleVariant, SampleSpec> = {
  settings: {
    title: 'Claude settings.json 最小起步模板',
    intro: '先把 Claude Code 当成 3 个区块来理解：权限、MCP、常用默认项。新手先配这三类就够了。',
    steps: [
      '先写 `permissions`，只放你愿意默认放行的操作。',
      '再写 `mcpServers`，先接 1 个最常用服务。',
      '最后再补 `model`、`language` 这类常用默认项。',
    ],
    pitfalls: [
      '不要一开始就把几十条 permissions 全写满，否则后面自己也看不懂。',
      'MCP 配置里最容易错的是 `command`、`args` 和环境变量，而不是 JSON 语法。',
      '不确定的键先删掉，用默认值，确认需要后再加回来。',
    ],
    starter: `{
  "permissions": {
    "allow": ["Read(**)", "Glob(**)", "Grep(**)"],
    "ask": ["Bash(git push:*)", "Bash(rm:*)"]
  },
  "mcpServers": {
    "repo-files": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/ABS/PATH/TO/YOUR/PROJECT"]
    }
  },
  "model": "claude-sonnet-4-20250514",
  "language": "zh-Hans"
}
`,
    docs: [
      { href: CLAUDE_DOC_LINKS.settings, label: 'Settings' },
      { href: CLAUDE_DOC_LINKS.permissions, label: '权限' },
      { href: CLAUDE_DOC_LINKS.mcp, label: 'MCP' },
      { href: CLAUDE_DOC_LINKS.settingsJsonSchema, label: 'JSON Schema' },
    ],
  },
  'home-claude-json': {
    title: '~/.claude.json 示例',
    intro: '只有当你的工具明确读取它时再改。否则优先维护 `~/.claude/settings.json`，避免两个全局文件都配一遍。',
    steps: [
      '先确认当前工具链真的使用这个文件。',
      '如果只是要配 Claude Code，回到 `~/.claude/settings.json` 更合适。',
      '尽量保持内容少而清楚。',
    ],
    pitfalls: ['最常见的问题是把它和 `~/.claude/settings.json` 混用。'],
    starter: `{
  "mcpServers": {
    "repo-files": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/ABS/PATH/TO/YOUR/PROJECT"]
    }
  }
}
`,
    docs: [
      { href: CLAUDE_DOC_LINKS.settings, label: 'Settings（对照）' },
      { href: CLAUDE_DOC_LINKS.memory, label: 'Memory' },
    ],
  },
  'claude-memory': {
    title: 'CLAUDE.md 模板',
    intro: '写成“短规则 + 明确边界 + 常用命令”的说明，比写成长篇背景更有效。',
    steps: [
      '先写项目目标和技术栈。',
      '再写绝对禁止事项。',
      '最后补 3 到 5 条最常用命令。',
    ],
    pitfalls: [
      '不要把整个 README 原封不动贴进来。',
      '避免空泛要求，例如“写好代码”。要改成可执行约束。',
    ],
    starter: `# Project Guide

## What this repo is
- A local admin UI for Claude / Agent config files.

## Always do
- Read existing code before editing.
- Keep UI copy short and explicit.
- Prefer the visual panels before raw JSON edits.

## Never do
- Do not delete unrelated local config files.
- Do not add secrets into committed config examples.

## Common commands
- \`pnpm dev\`
- \`pnpm build\`
`,
    docs: [{ href: CLAUDE_DOC_LINKS.memory, label: 'Memory' }],
  },
  'claude-hooks': {
    title: 'Hooks 最小模板',
    intro: '先做一个可验证的小 Hook。只有它稳定了，再扩展更多事件。',
    steps: [
      '先选一个事件，例如 SessionStart。',
      '命令先只做打印或轻量检查。',
      '确认重复触发也安全。',
    ],
    pitfalls: ['Hook 最怕“一触发就改环境”，排错会很痛苦。'],
    starter: `{
  "SessionStart": [
    {
      "matcher": "",
      "hooks": [
        {
          "type": "command",
          "command": "/Users/you/.claude/hooks/session-start.sh"
        }
      ]
    }
  ]
}
`,
    docs: [
      { href: CLAUDE_DOC_LINKS.hooks, label: 'Hooks' },
      { href: CLAUDE_DOC_LINKS.hooksGuide, label: 'Hooks 指南' },
    ],
  },
  'claude-mcp': {
    title: 'Claude MCP 模板',
    intro: 'MCP 最实用的起步方式，是只接一个你真的会用的服务。',
    steps: [
      '先选“文件系统”或“GitHub”这类高频服务。',
      '把路径或 token 换成你自己的值。',
      '先在终端里单独验证命令能跑。',
    ],
    pitfalls: ['不要为了“以后可能有用”先接一堆服务。'],
    starter: `{
  "mcpServers": {
    "repo-files": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/ABS/PATH/TO/YOUR/PROJECT"]
    }
  }
}
`,
    docs: [{ href: CLAUDE_DOC_LINKS.mcp, label: 'MCP' }],
  },
  'claude-config': {
    title: '额外 config.json 示例',
    intro: '只有你确认某个工具链会读取它时再维护。否则宁可不写，也不要制造第二个真相来源。',
    steps: [
      '先确认哪个程序会读它。',
      '把职责限制在少数几个明确字段。',
      '和 `settings.json` 重叠时，优先收敛到一个入口。',
    ],
    pitfalls: ['不确定用途时，建议先留空。'],
    starter: `{
  "note": "Only keep fields here when your toolchain really reads this file."
}
`,
    docs: [{ href: CLAUDE_DOC_LINKS.settings, label: 'Settings' }],
  },
  'cursor-mcp': {
    title: 'Cursor mcp.json 模板',
    intro: 'Cursor 的 MCP 配置思路和 Claude 类似：先接一个最有价值的服务。',
    steps: [
      '先写一个服务条目。',
      '把绝对路径换成你自己的项目路径。',
      '确认服务命令可在本机单独启动。',
    ],
    pitfalls: ['服务太多时，自己都记不住哪个是干什么的。'],
    starter: `{
  "mcpServers": {
    "repo-files": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/ABS/PATH/TO/YOUR/PROJECT"]
    }
  }
}
`,
    docs: [{ href: AGENT_DOC_LINKS.cursorMcp, label: 'MCP' }],
  },
  'cursor-cli-config': {
    title: 'Cursor cli-config.json 模板',
    intro: 'CLI 配置只适合放稳定默认项，不适合承载大量项目说明。',
    steps: [
      '先写 1 到 2 个你确定需要长期生效的默认项。',
      '一次只验证一个改动。',
      '如果一个字段你自己都解释不清，就先不要写。',
    ],
    pitfalls: ['不要把项目级规则误放到全局 CLI 配置。'],
    starter: `{
  "$schema": "https://cursor.com/schema/cli-config.json"
}
`,
    docs: [{ href: AGENT_DOC_LINKS.cursorCliConfig, label: 'CLI 配置' }],
  },
  'codex-config': {
    title: 'Codex config.toml 模板',
    intro: 'Codex 的 `config.toml` 更适合维护清楚、稳定的默认项。先少写，后续再加。',
    steps: [
      '先按功能分段，不要所有键混在一起。',
      '新增一个默认项，就新开一次会话验证一次。',
      '项目说明放 AGENTS.md，不要都塞进 TOML。',
    ],
    pitfalls: ['最常见的问题是历史配置越来越多，但没人知道哪些还生效。'],
    starter: `model = "gpt-5.4"

[profiles.default]
approval_policy = "never"
sandbox_mode = "danger-full-access"
`,
    docs: [{ href: AGENT_DOC_LINKS.codexConfig, label: 'Codex 配置' }],
  },
  'gemini-settings': {
    title: 'Gemini settings.json 模板',
    intro: 'Gemini CLI 的 settings.json 适合放全局默认值，不适合堆很多项目上下文。',
    steps: [
      '先写当前真正需要的 1 到 3 个字段。',
      '项目知识放上下文文件，不要全塞进 settings。',
      '每次加项后做最小验证。',
    ],
    pitfalls: ['全局和项目层设置混在一起时，最容易造成“改了没效果”的错觉。'],
    starter: `{
  "theme": "light"
}
`,
    docs: [{ href: AGENT_DOC_LINKS.geminiConfig, label: 'Gemini CLI 配置' }],
  },
  'opencode-config': {
    title: 'OpenCode opencode.json 模板',
    intro: 'OpenCode 主配置更像“全局默认值”，要尽量少、稳、容易解释。',
    steps: [
      '先只改主行为相关的核心默认项。',
      '展示层偏好放到 `tui.json`。',
      '技能、代理、插件不要混进主配置里。',
    ],
    pitfalls: ['一份主配置承担太多职责时，后面会越来越难理解。'],
    starter: `{
  "theme": "light"
}
`,
    docs: [{ href: AGENT_DOC_LINKS.openCodeConfig, label: '配置' }],
  },
  'opencode-tui': {
    title: 'OpenCode tui.json 模板',
    intro: '这份文件只管 TUI 展示层。适合做界面偏好，不适合写 Agent 行为。',
    steps: [
      '先只改一个视觉项。',
      '改完立刻看界面效果。',
      '行为设置和界面设置分开理解。',
    ],
    pitfalls: ['如果你改的是 Agent 行为，方向就错了。'],
    starter: `{
  "theme": "light"
}
`,
    docs: [{ href: AGENT_DOC_LINKS.openCodeConfig, label: '配置' }],
  },
  'generic-json': {
    title: '通用 JSON 起步模板',
    intro: '当你还没完全确定这份 JSON 的结构时，先把用途写成一个最小对象，再逐步补字段。',
    steps: [
      '先确认根对象应该长什么样。',
      '一次只新增一个字段。',
      '写完就回到结构化或原始文件页验证。',
    ],
    pitfalls: ['不要一边猜字段名一边堆很多层嵌套。'],
    starter: `{
  "example": true
}
`,
    docs: [{ href: CLAUDE_DOC_LINKS.settingsJsonSchema, label: 'Claude Schema（若相关）' }],
  },
  'generic-text': {
    title: '通用文本模板',
    intro: '对 Markdown 或规则文本，先写“用途、边界、示例”三段，通常就够用了。',
    steps: [
      '先说明它是给谁看的。',
      '再写允许做什么、不允许做什么。',
      '最后给一个最小示例。',
    ],
    pitfalls: ['长篇背景介绍太多时，真正的规则会被淹没。'],
    starter: `# Purpose

Write who this file is for.

## Rules
- Do:
- Do not:

## Example
- One short example
`,
    docs: [
      { href: CLAUDE_DOC_LINKS.skills, label: 'Skills' },
      { href: CLAUDE_DOC_LINKS.subagents, label: 'Subagents' },
    ],
  },
}

export function FileSamplePanel(props: FileSamplePanelProps) {
  const { variant, fileLabel } = props
  const spec = SAMPLE_SPEC[variant]
  const [draft, setDraft] = useState(spec.starter)

  useEffect(() => {
    setDraft(spec.starter)
  }, [spec])

  const samplePath = useMemo(() => {
    const trimmed = fileLabel.trim()
    return trimmed.length > 0 ? trimmed : 'untitled'
  }, [fileLabel])

  return (
    <div className="app-tab-pane-body">
      <Space direction="vertical" size="middle" style={{ flexShrink: 0, marginBottom: 10 }}>
        <div>
          <Title level={5} style={{ marginTop: 0, marginBottom: 8 }}>
            {spec.title}
          </Title>
          <Paragraph style={{ marginBottom: 8 }}>{spec.intro}</Paragraph>
          <DocLinkBar items={spec.docs} />
          <Text type="secondary" style={{ display: 'block', marginTop: 4, fontSize: 12 }}>
            这是可编辑草稿，不会自动写回磁盘。
          </Text>
        </div>

        <Alert
          type="info"
          showIcon
          message="先这样理解和下手"
          description={
            <ol style={{ margin: 0, paddingLeft: 18 }}>
              {spec.steps.map((line) => (
                <li key={line} style={{ marginBottom: 4 }}>
                  {line}
                </li>
              ))}
            </ol>
          }
        />

        <Card size="small" title="常见坑">
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {spec.pitfalls.map((line) => (
              <li key={line} style={{ marginBottom: 4 }}>
                {line}
              </li>
            ))}
          </ul>
        </Card>
      </Space>

      <div style={{ flex: 1, minHeight: 0 }}>
        <SourceCodeEditor fileNameOrPath={samplePath} value={draft} onChange={setDraft} height="100%" />
      </div>
    </div>
  )
}
