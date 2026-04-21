/**
 * 配置中心「常用选项」结构化表单：中文说明 + 示例值（与官方 settings / Schema 对齐，便于对照文档修改）。
 */
export type ScalarFieldMeta = {
  /** 中文说明 */
  zh: string
  /** 典型取值示例（展示用，不必与当前文件一致） */
  example: string
}

export const SCALAR_FIELD_META: Record<string, ScalarFieldMeta> = {
  $schema: {
    zh: 'JSON Schema 地址，便于编辑器做键名提示与校验。',
    example: '"https://json.schemastore.org/claude-code-settings.json"',
  },
  model: {
    zh: '覆盖默认对话模型；也可用环境变量 ANTHROPIC_MODEL 等细粒度控制。',
    example: '"claude-sonnet-4-20250514"',
  },
  language: {
    zh: '模型回复偏好语言（自然语言名或区域标签，无固定枚举）。',
    example: '"zh-Hans" 或 "english"',
  },
  agent: {
    zh: '与子代理 / 默认 agent 相关的字符串配置（以当前版本文档为准）。',
    example: '""',
  },
  autoUpdatesChannel: {
    zh: '自动更新通道：仅 stable（偏稳、略滞后）或 latest（最新）。',
    example: '"stable" | "latest"',
  },
  effortLevel: {
    zh: 'Opus 4.6 等模型的推理力度档位。',
    example: '"low" | "medium" | "high"',
  },
  defaultShell: {
    zh: 'Claude Code 子进程使用的 Shell 绝对路径。',
    example: '"/bin/zsh"',
  },
  minimumVersion: {
    zh: '要求的 Claude Code 最低版本（semver）。',
    example: '"2.0.0"',
  },
  apiKeyHelper: {
    zh: '可执行脚本路径：运行时执行，stdout 输出鉴权信息；空表示不用。',
    example: '"/usr/local/bin/claude-api-helper.sh"',
  },
  disableAutoMode: {
    zh: '是否关闭自动模式相关行为（以产品文档为准）。',
    example: 'true 或 false',
  },
  forceLoginMethod: {
    zh: '强制登录方式；空表示不强制。非空时仅 claudeai（Pro/Max）或 console（Console 计费）。',
    example: '"" | "claudeai" | "console"',
  },
  awsAuthRefresh: {
    zh: '刷新 AWS 登录的脚本或命令（字符串）；Schema 为 string，勿写布尔。',
    example: '"aws sso login --profile myprofile"',
  },
  awsCredentialExport: {
    zh: '导出 AWS 凭证的脚本路径（字符串）；勿写布尔。',
    example: '"/usr/local/bin/export-aws-creds.sh"',
  },
  theme: {
    zh: '界面主题字符串（以当前客户端支持为准）。',
    example: '"dark" | "light"',
  },
  alwaysThinkingEnabled: {
    zh: '是否默认开启 extended thinking（扩展思考）。',
    example: 'true 或 false',
  },
  disableAllHooks: {
    zh: '为 true 时禁用全部 hooks 与 statusLine；托管策略下可能不可被用户覆盖。',
    example: 'true 或 false',
  },
  awaySummaryEnabled: {
    zh: '离开/闲置摘要类能力开关（以产品说明为准）。',
    example: 'true 或 false',
  },
  includeCoAuthoredBy: {
    zh: '是否在 git 提交/PR 中带 Co-authored-by（已弃用，推荐 attribution）。',
    example: 'true 或 false',
  },
  includeGitInstructions: {
    zh: '是否在系统提示中包含内置 git / PR 工作流说明。',
    example: 'true 或 false',
  },
  enableAllProjectMcpServers: {
    zh: '是否自动批准项目内声明的全部 MCP。',
    example: 'true 或 false',
  },
  fastModePerSessionOptIn: {
    zh: '为 true 时每会话需单独用 /fast 开启 fast mode，不跨会话持久化。',
    example: 'true 或 false',
  },
  disableSkillShellExecution: {
    zh: '是否禁止 Skill 相关 Shell 执行（以版本文档为准）。',
    example: 'true 或 false',
  },
  cleanupPeriodDays: {
    zh: '聊天记录保留天数；整数 ≥0，0 表示不自动清理。',
    example: '30',
  },
  feedbackSurveyRate: {
    zh: '会话结束满意度问卷出现概率，0～1 的小数。',
    example: '0.05',
  },
}

/** 通用 JSON 结构化视图：常见非 settings 键的补充说明（如 package.json） */
export const COMMON_JSON_KEY_HINTS: Record<string, ScalarFieldMeta> = {
  name: { zh: 'npm 包名。', example: '"my-app"' },
  version: { zh: 'semver 版本号。', example: '"1.0.0"' },
  private: { zh: '为 true 时不发布到公共 registry。', example: 'true' },
  type: { zh: 'Node 模块类型，常见 module 表示 ESM。', example: '"module"' },
  scripts: { zh: 'npm scripts 命令表。', example: '{ "dev": "vite" }' },
  dependencies: { zh: '运行时依赖。', example: '{ "react": "^19.0.0" }' },
  devDependencies: { zh: '仅开发依赖。', example: '{ "typescript": "^5.0.0" }' },
  engines: { zh: 'Node / 包管理器版本要求。', example: '{ "node": ">=20" }' },
  mcpServers: { zh: 'MCP 服务配置（stdio 或 url）。', example: '{ "x": { "command": "npx", "args": [] } }' },
  permissions: { zh: 'Claude Code allow/deny/ask 规则。', example: '{ "allow": ["Read(**)"] }' },
  env: { zh: '注入子进程的环境变量表。', example: '{ "NODE_ENV": "development" }' },
  hooks: { zh: 'Claude Code 生命周期钩子 JSON。', example: '{ "SessionStart": [] }' },
  plugins: { zh: '插件 id 列表。', example: '["@anthropic-ai/claude-code"]' },
}

export function outlineHintForKey(key: string): ScalarFieldMeta {
  const m = SCALAR_FIELD_META[key] ?? COMMON_JSON_KEY_HINTS[key]
  if (m) {
    return m
  }
  return { zh: '（无内置说明，请查阅对应格式文档）', example: '—' }
}

export function typeExampleSnippet(value: unknown): string {
  if (value === null) {
    return 'null'
  }
  if (Array.isArray(value)) {
    return '[]'
  }
  switch (typeof value) {
    case 'string':
      return '"..."'
    case 'number':
      return '0'
    case 'boolean':
      return 'true | false'
    case 'object':
      return '{ ... }'
    default:
      return '—'
  }
}
