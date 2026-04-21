import { Alert, Card, Space, Typography } from 'antd'
import { AGENT_DOC_LINKS } from '../agentOfficialDocs'
import { CLAUDE_DOC_LINKS, type DocLinkItem } from '../claudeOfficialDocs'
import type { WorkspaceHandledKind } from '../workspaceHandledPaths'
import { DocLinkBar } from './DocLinkBar'

const { Paragraph, Text, Title } = Typography

type GuideSpec = {
  title: string
  intro: string
  first: string[]
  details: string[]
  avoid?: string[]
  docs: DocLinkItem[]
}

const GUIDE: Record<WorkspaceHandledKind, GuideSpec> = {
  'claude-root': {
    title: '~/.claude',
    intro: 'Claude Code 的全局配置根目录。大多数用户先看 `settings.json`，需要复用能力时再看 `skills/`、`agents/`、`plugins/`。',
    first: [
      '先打开 `settings.json`，只改你确定需要的几类：权限、MCP、常用选项。',
      '想给 Claude 固定一套可复用工作流时，用 `skills/`。',
      '想定义不同职责的子代理时，用 `agents/`。',
    ],
    details: ['其余文件很多是运行时产物或兼容层，不确定时不要批量删除。'],
    docs: [
      { href: CLAUDE_DOC_LINKS.settings, label: 'Settings' },
      { href: CLAUDE_DOC_LINKS.skills, label: 'Skills' },
      { href: CLAUDE_DOC_LINKS.subagents, label: 'Subagents' },
      { href: CLAUDE_DOC_LINKS.plugins, label: 'Plugins' },
    ],
  },
  'visual-settings': {
    title: 'Claude settings.json',
    intro: '这是 Claude Code 最重要的一份全局 JSON。新手一般只需要先理解 permissions、mcpServers、model/language 这几块。',
    first: [
      '先配 `permissions`，决定模型默认能读什么、写什么、哪些操作必须先问你。',
      '再配 `mcpServers`，把需要的外部工具接进来。',
      '最后再考虑 `hooks`、`plugins` 这类进阶能力。',
    ],
    details: ['右侧“结构化”页适合新手，“文件”页适合直接看原始 JSON。'],
    docs: [
      { href: CLAUDE_DOC_LINKS.settings, label: 'Settings' },
      { href: CLAUDE_DOC_LINKS.permissions, label: '权限' },
      { href: CLAUDE_DOC_LINKS.mcp, label: 'MCP' },
      { href: CLAUDE_DOC_LINKS.hooks, label: 'Hooks' },
    ],
  },
  'home-claude-json': {
    title: '~/.claude.json',
    intro: '这是主目录同级的全局 JSON，不等于 `~/.claude/settings.json`。只有在你的实际工具链明确用它时，才建议在这里写配置。',
    first: [
      '先确认你当前要改的是不是这个文件，而不是 `~/.claude/settings.json`。',
      '若你只是想配 Claude Code，通常优先改 `~/.claude/settings.json`。',
      '保留结构尽量简单，避免同时在两个全局文件里维护相同设置。',
    ],
    details: ['这个文件不存在也正常；保存时可以创建。'],
    docs: [
      { href: CLAUDE_DOC_LINKS.settings, label: 'Settings（对照）' },
      { href: CLAUDE_DOC_LINKS.memory, label: 'Memory' },
    ],
  },
  'claude-memory-file': {
    title: 'CLAUDE.md',
    intro: '这是给 Claude 的长期说明文档，适合写项目背景、约束、代码风格、禁区和常见命令。',
    first: [
      '先写“项目是做什么的”。',
      '再写“绝对不要做什么”。',
      '最后补“最常用命令”和“代码修改规则”。',
    ],
    details: ['它更像协作说明书，不是 JSON 配置。句子短、规则少、可执行，比大段散文更有效。'],
    docs: [{ href: CLAUDE_DOC_LINKS.memory, label: 'Memory' }],
  },
  'claude-hooks-file': {
    title: 'Hooks 配置',
    intro: 'Hooks 用来在某些事件触发时执行脚本。只有你已经有明确自动化动作时，才建议启用。',
    first: [
      '先只做一个简单事件，例如会话开始时打印项目路径。',
      '脚本尽量独立成单独文件，再在 hooks 配置里引用。',
      '确认脚本可重复执行、失败时不会破坏环境。',
    ],
    details: ['不要一开始就挂很多 Hook；越自动，越要可预期。'],
    docs: [
      { href: CLAUDE_DOC_LINKS.hooks, label: 'Hooks' },
      { href: CLAUDE_DOC_LINKS.hooksGuide, label: 'Hooks 指南' },
    ],
  },
  'claude-mcp-file': {
    title: 'Claude MCP 配置',
    intro: 'MCP 用来给模型接外部工具。优先只接你真的会用的几个，不要先堆满。',
    first: [
      '先接一个最有价值的服务，例如文件系统或 GitHub。',
      '能只读就先只读，路径和令牌都先最小化。',
      '确认 `command`、`args` 能在本机单独跑通。',
    ],
    details: ['MCP 的问题大多不是 JSON 语法，而是命令、参数、环境变量没配对。'],
    docs: [{ href: CLAUDE_DOC_LINKS.mcp, label: 'MCP' }],
  },
  'claude-config-file': {
    title: 'Claude config.json',
    intro: '这类额外 `config.json` 往往是某些安装方式或工具链加出来的补充配置，不一定每台机器都有。',
    first: [
      '先确认你的环境确实在读取这份文件。',
      '只有能在官方文档或工具输出里看到它被引用时，再改它。',
      '如果同样的项在 `settings.json` 也有，优先统一到一个入口维护。',
    ],
    details: ['不确定用途时，建议少改，先查文档。'],
    docs: [{ href: CLAUDE_DOC_LINKS.settings, label: 'Settings' }],
  },
  'skills-dir': {
    title: '~/.claude/skills',
    intro: '这里放可复用的技能目录。每个技能通常是一个子目录，里面至少有 `SKILL.md`。',
    first: [
      '一个技能只解决一类稳定问题。',
      '`SKILL.md` 顶部写清 `name` 和 `description`。',
      '脚本、参考资料都放在技能目录内部，避免散落。',
    ],
    details: ['如果你已经有共享技能目录，也可以把这里做成软链接或镜像。'],
    docs: [
      { href: CLAUDE_DOC_LINKS.skills, label: 'Skills' },
      { href: CLAUDE_DOC_LINKS.modelConfig, label: '模型与配置' },
    ],
  },
  'agents-dir': {
    title: '~/.claude/agents',
    intro: '这里放 Claude 子代理定义。每个 Agent 通常是一份 Markdown，描述角色、输入输出和边界。',
    first: [
      '先按职责拆，而不是按模型名拆。',
      '每个 Agent 的输入输出要写得明确。',
      '把“不允许做什么”写在前面，比长篇愿景更重要。',
    ],
    details: ['如果一个 Agent 的说明很难说清，通常说明职责拆得还不够准。'],
    docs: [{ href: CLAUDE_DOC_LINKS.subagents, label: 'Subagents' }],
  },
  'plugins-dir': {
    title: '~/.claude/plugins',
    intro: '这里是 Claude 插件相关的本地目录。真正的安装和列出通常由 CLI 管，目录本身多是落地产物。',
    first: [
      '先在 `settings.json` 的 `plugins` 字段里确认要启用哪些插件。',
      '安装、列出优先用上方 CLI 按钮，不要盲改展开后的文件。',
      '只在你明确知道插件本地结构时，才直接编辑目录内容。',
    ],
    details: ['大部分时候，插件目录更适合“看”和“排错”，不是手工主编辑面。'],
    docs: [
      { href: CLAUDE_DOC_LINKS.plugins, label: 'Plugins' },
      { href: CLAUDE_DOC_LINKS.mcp, label: 'MCP' },
    ],
  },
  'cursor-root': {
    title: '~/.cursor',
    intro: 'Cursor 的全局目录。对普通用户最值得关心的通常是 `mcp.json` 和 `cli-config.json`；其余很多是运行记录或内部数据。',
    first: [
      '改 MCP 就看 `mcp.json`。',
      '改 CLI 行为就看 `cli-config.json`。',
      '像 `projects/`、`plans/`、`terminals/` 这类目录，通常不要手工改。',
    ],
    details: ['如果你想整理规则，优先先确认它是项目级规则还是你自己的本地约定。'],
    docs: [
      { href: AGENT_DOC_LINKS.cursorCliConfig, label: 'CLI 配置' },
      { href: AGENT_DOC_LINKS.cursorMcp, label: 'MCP' },
      { href: AGENT_DOC_LINKS.cursorRules, label: 'Rules' },
    ],
  },
  'cursor-mcp-file': {
    title: 'Cursor mcp.json',
    intro: 'Cursor 的全局 MCP 文件。作用和 Claude 的 MCP 类似，都是把外部工具接给 Agent。',
    first: [
      '先只加一个服务，验证可以正常连接。',
      '把 token 放环境变量，不要直接硬写进文件。',
      '服务名用短而稳定的名字，后续好引用。',
    ],
    details: ['如果一个服务加进去后总出错，优先检查命令本身能否在终端单独运行。'],
    docs: [{ href: AGENT_DOC_LINKS.cursorMcp, label: 'MCP' }],
  },
  'cursor-cli-config-file': {
    title: 'Cursor cli-config.json',
    intro: '这份文件管 Cursor CLI 本身的行为，而不是项目代码规则。',
    first: [
      '只写你确定需要长期生效的 CLI 选项。',
      '新增一项后，重启或重新进入对应会话再验证。',
      '不确定的键先查官方配置文档，不要从网络帖子拼凑。',
    ],
    details: ['CLI 配置适合做默认行为，不适合承载大量项目说明。'],
    docs: [{ href: AGENT_DOC_LINKS.cursorCliConfig, label: 'CLI 配置' }],
  },
  'cursor-rules-dir': {
    title: '.cursor/rules',
    intro: 'Rules 用来给 Cursor 提供稳定的行为约束。适合短规则、明确边界、固定流程。',
    first: [
      '每条规则只讲一件事。',
      '把触发条件和禁止项写具体。',
      '避免把整份团队文档原样塞进 rule。它应该短、硬、清楚。',
    ],
    details: ['如果规则内容越来越像教程，说明它更适合写到 README 或项目文档。'],
    docs: [{ href: AGENT_DOC_LINKS.cursorRules, label: 'Rules' }],
  },
  'codex-root': {
    title: '~/.codex',
    intro: 'Codex 的全局目录。通常真正需要手改的主要是 `config.toml`；其它如日志、会话、缓存，多数是运行产物。',
    first: [
      '改默认行为、模型或策略时，优先看 `config.toml`。',
      '日志和 sessions 用来看问题，不要当配置写入口。',
      '如果你要写长期指令，通常还需要配合 `AGENTS.md` 这类说明文件。',
    ],
    details: ['配置尽量集中在少数入口，不要一边改 config、一边靠临时环境变量补丁。'],
    docs: [
      { href: AGENT_DOC_LINKS.codexConfig, label: 'Codex 配置' },
      { href: AGENT_DOC_LINKS.codexAgents, label: 'AGENTS.md' },
    ],
  },
  'codex-config-file': {
    title: 'Codex config.toml',
    intro: '这是 Codex CLI 的主要全局配置文件。和 JSON 相比，TOML 更适合写层级少、注释少的稳定默认项。',
    first: [
      '先只改一两个你能验证的默认项。',
      '保持分组清楚，不要把无关项堆在同一段。',
      '改完后立刻新开一次会话验证，不要积累一堆变更一起排错。',
    ],
    details: ['如果你更依赖项目说明，记得把“为什么这么配”写进 AGENTS.md，而不是写死在注释里。'],
    docs: [{ href: AGENT_DOC_LINKS.codexConfig, label: 'Codex 配置' }],
  },
  'gemini-root': {
    title: '~/.gemini',
    intro: 'Gemini CLI 的全局目录。普通用户最常碰到的就是 `settings.json`，另外还有 `GEMINI.md` 这类上下文文件概念。',
    first: [
      '先改 `settings.json`，只处理你真正理解的设置。',
      '项目级说明优先放在上下文文件里，不要把一切都塞进 settings。',
      '新增配置后做一次最小验证，确认 CLI 真在读取它。',
    ],
    details: ['Gemini 的配置既有全局，也有项目级；别把两层职责混在一起。'],
    docs: [{ href: AGENT_DOC_LINKS.geminiConfig, label: 'Gemini CLI 配置' }],
  },
  'gemini-settings-file': {
    title: 'Gemini settings.json',
    intro: 'Gemini CLI 的主 JSON 配置。适合放稳定的默认行为，不适合写长篇项目说明。',
    first: [
      '先保留最少字段，只写当前用得到的。',
      '值不确定时优先删掉，回退到默认行为。',
      '如果你在项目里还会配 `.gemini/settings.json`，记得区分全局和项目层优先级。',
    ],
    details: ['这类文件最怕“历史遗留键很多，但没人知道哪些还生效”。'],
    docs: [{ href: AGENT_DOC_LINKS.geminiConfig, label: 'Gemini CLI 配置' }],
  },
  'opencode-root': {
    title: '~/.config/opencode',
    intro: 'OpenCode 的官方全局目录。这里一般会有 `opencode.json`、`tui.json`，以及 `agents/`、`skills/`、`plugins/` 子目录。',
    first: [
      '改主行为看 `opencode.json`。',
      '改终端 UI 看 `tui.json`。',
      '想加能力时再看 `agents/`、`skills/`、`plugins/`。',
    ],
    details: ['这次已按官方目录修到 `~/.config/opencode`，不再把它误当成 `~/.opencode`。'],
    docs: [
      { href: AGENT_DOC_LINKS.openCodeConfig, label: '配置' },
      { href: AGENT_DOC_LINKS.openCodeAgents, label: 'Agents' },
      { href: AGENT_DOC_LINKS.openCodeSkills, label: 'Skills' },
      { href: AGENT_DOC_LINKS.openCodePlugins, label: 'Plugins' },
    ],
  },
  'opencode-config-file': {
    title: 'OpenCode opencode.json',
    intro: 'OpenCode 的主配置文件。建议把它当成“全局默认值”来维护，尽量稳定、少而清楚。',
    first: [
      '先改最常用的默认项，不要一上来就全面自定义。',
      '功能性配置和展示性配置分开理解。',
      '项目相关说明不要挤进这里，放到 agent/skill 或项目文档更合适。',
    ],
    details: ['如果一个字段只是偶尔实验，先别放进长期全局配置。'],
    docs: [{ href: AGENT_DOC_LINKS.openCodeConfig, label: '配置' }],
  },
  'opencode-tui-file': {
    title: 'OpenCode tui.json',
    intro: '这份文件控制 TUI 界面的展示偏好。适合视觉层、交互层设置，不适合业务逻辑。',
    first: [
      '只改你真正感知得到的界面项。',
      '改一项看一项，不要一次改很多视觉参数。',
      '如果某项不好理解，优先回看文档里的默认行为描述。',
    ],
    details: ['展示层配置和 agent 行为配置要分开看，这样排错更快。'],
    docs: [{ href: AGENT_DOC_LINKS.openCodeConfig, label: '配置' }],
  },
  'opencode-agents-dir': {
    title: 'OpenCode agents/',
    intro: 'OpenCode 的 Agent 目录。适合定义不同职责的代理角色。',
    first: [
      '先按“任务类型”拆角色。',
      '每个角色都写清边界和输出。',
      '职责重叠太多时，后续使用会很混乱。',
    ],
    details: ['一个 Agent 如果需要引用很多外部规则，往往说明它应该再拆。'],
    docs: [{ href: AGENT_DOC_LINKS.openCodeAgents, label: 'Agents' }],
  },
  'opencode-skills-dir': {
    title: 'OpenCode skills/',
    intro: 'OpenCode 的技能目录。适合放可复用的小工作流和结构化说明。',
    first: [
      '一项技能只负责一个稳定流程。',
      '先写“什么时候触发”和“做完产出什么”。',
      '脚本和素材跟技能放在一起，方便迁移。',
    ],
    details: ['技能是复用单元，不是文档仓库。'],
    docs: [{ href: AGENT_DOC_LINKS.openCodeSkills, label: 'Skills' }],
  },
  'opencode-plugins-dir': {
    title: 'OpenCode plugins/',
    intro: 'OpenCode 的插件目录。适合放扩展包、本地插件或插件相关配置。',
    first: [
      '优先确认插件是“安装入口”还是“展开目录”。',
      '只有清楚结构时才手工改里面的文件。',
      '插件越多，越要记录用途，避免以后不知道哪个还在用。',
    ],
    details: ['插件目录更适合管理扩展，不适合承载日常提示词。'],
    docs: [{ href: AGENT_DOC_LINKS.openCodePlugins, label: 'Plugins' }],
  },
  'agents-root': {
    title: '~/.agents',
    intro: '这是共享 Agent/Skill 资产的总目录。你当前环境里，它被当成多工具共用的单一事实来源。',
    first: [
      '把真正想跨工具复用的技能放这里。',
      '避免在 `.cursor/skills`、`.claude/skills`、`.agents/skills` 维护多份副本。',
      '先确认是否应该做成共享技能，再决定是否放这里。',
    ],
    details: ['这里更像“共享资产仓”，不是某单一工具的私有配置目录。'],
    docs: [{ href: AGENT_DOC_LINKS.openCodeSkills, label: 'Skills（兼容）' }],
  },
  'agents-skills-dir': {
    title: '~/.agents/skills',
    intro: '这是当前环境里的共享技能单一事实来源。多个工具可以通过软链接或兼容路径读取这里的技能。',
    first: [
      '每个技能一个目录，必备 `SKILL.md`。',
      '共享技能只保留通用约束，不写某个仓库私有信息。',
      '项目私有技能更适合放在项目目录里，而不是全局共享目录。',
    ],
    details: ['如果某个技能只适合一个仓库，用全局共享反而会让它更难维护。'],
    docs: [{ href: AGENT_DOC_LINKS.openCodeSkills, label: 'Skills' }],
  },
}

export type HandledPathGuidePanelProps = {
  kind: WorkspaceHandledKind
  displayPath?: string | null
  absolutePath?: string | null
}

export function HandledPathGuidePanel(props: HandledPathGuidePanelProps) {
  const { kind, displayPath, absolutePath } = props
  const spec = GUIDE[kind]

  return (
    <Space direction="vertical" size="large" style={{ width: '100%', maxWidth: 920 }}>
      <div>
        <Title level={4} style={{ marginTop: 0, marginBottom: 8 }}>
          {spec.title}
        </Title>
        {displayPath ? (
          <Paragraph copyable={absolutePath ? { text: absolutePath } : undefined} style={{ marginBottom: 8 }}>
            <Text type="secondary">路径：</Text> <Text code>{displayPath}</Text>
          </Paragraph>
        ) : null}
        <Paragraph style={{ marginBottom: 8 }}>{spec.intro}</Paragraph>
        <DocLinkBar items={spec.docs} />
      </div>

      <Alert
        type="info"
        showIcon
        message="建议顺序"
        description={
          <ol style={{ paddingLeft: 18, margin: 0 }}>
            {spec.first.map((line) => (
              <li key={line} style={{ marginBottom: 4 }}>
                {line}
              </li>
            ))}
          </ol>
        }
      />

      <Card size="small" title="理解这类路径时要抓住的点">
        <ul style={{ marginTop: 0, marginBottom: 0, paddingLeft: 18 }}>
          {spec.details.map((line) => (
            <li key={line} style={{ marginBottom: 6 }}>
              {line}
            </li>
          ))}
        </ul>
      </Card>

      {spec.avoid?.length ? (
        <Card size="small" title="容易踩坑的地方">
          <ul style={{ marginTop: 0, marginBottom: 0, paddingLeft: 18 }}>
            {spec.avoid.map((line) => (
              <li key={line} style={{ marginBottom: 6 }}>
                {line}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </Space>
  )
}
