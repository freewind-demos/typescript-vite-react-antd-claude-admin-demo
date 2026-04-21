export const STRING_SCALAR_KEYS = [
  '$schema',
  'model',
  'language',
  'agent',
  'autoUpdatesChannel',
  'effortLevel',
  'defaultShell',
  'minimumVersion',
  'apiKeyHelper',
  'disableAutoMode',
  'forceLoginMethod',
  'awsAuthRefresh',
  'awsCredentialExport',
  'theme',
] as const

export const BOOLEAN_SCALAR_KEYS = [
  'alwaysThinkingEnabled',
  'disableAllHooks',
  'awaySummaryEnabled',
  'includeCoAuthoredBy',
  'includeGitInstructions',
  'enableAllProjectMcpServers',
  'fastModePerSessionOptIn',
  'disableSkillShellExecution',
] as const

export const NUMBER_SCALAR_KEYS = ['cleanupPeriodDays', 'feedbackSurveyRate'] as const

/** 在「配置中心」里用表单展示与合并的顶层键（其余键落在「其它 JSON」） */
export const STRUCTURED_TOP_KEYS = new Set<string>([
  'permissions',
  'env',
  'companyAnnouncements',
  'mcpServers',
  'hooks',
  'plugins',
  ...STRING_SCALAR_KEYS,
  ...BOOLEAN_SCALAR_KEYS,
  ...NUMBER_SCALAR_KEYS,
])

export type PermissionsShape = { allow: string[]; deny: string[]; ask: string[] }

export function normalizePermissions(raw: unknown): PermissionsShape {
  const base: PermissionsShape = { allow: [], deny: [], ask: [] }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base
  }
  const o = raw as Record<string, unknown>
  for (const k of ['allow', 'deny', 'ask'] as const) {
    const v = o[k]
    if (Array.isArray(v)) {
      base[k] = v.filter((x): x is string => typeof x === 'string')
    }
  }
  return base
}

export function normalizeEnv(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return out
  }
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'string') {
      out[k] = v
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      out[k] = String(v)
    }
  }
  return out
}

export function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return []
  }
  return raw.filter((x): x is string => typeof x === 'string')
}

export function remainingTopKeys(obj: Record<string, unknown>): string[] {
  return Object.keys(obj)
    .filter((k) => !STRUCTURED_TOP_KEYS.has(k))
    .sort((a, b) => a.localeCompare(b))
}
