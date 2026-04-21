import { isMcpServers } from './parseConfig'

export type McpRow = {
  key: string
  command: string
  argsText: string
  envText: string
  extraText: string
}

export function mcpServerToRow(name: string, srv: Record<string, unknown>): McpRow {
  const { command, args, env, ...rest } = srv
  const cmd = typeof command === 'string' ? command : ''
  let argsText = '[]'
  if (Array.isArray(args)) {
    argsText = JSON.stringify(args)
  } else if (args !== undefined) {
    argsText = JSON.stringify(args)
  }
  let envText = ''
  if (env !== undefined) {
    envText = typeof env === 'object' && env !== null ? JSON.stringify(env, null, 2) : JSON.stringify(env)
  }
  const extraKeys = Object.keys(rest)
  const extraText = extraKeys.length > 0 ? JSON.stringify(rest, null, 2) : '{}'
  return {
    key: name,
    command: cmd,
    argsText,
    envText,
    extraText,
  }
}

export function rowToMcpServer(row: McpRow): Record<string, unknown> {
  let args: unknown = []
  try {
    args = JSON.parse(row.argsText) as unknown
    if (!Array.isArray(args)) {
      args = []
    }
  } catch {
    args = []
  }
  let env: unknown = undefined
  if (row.envText.trim().length > 0) {
    try {
      env = JSON.parse(row.envText) as unknown
    } catch {
      env = {}
    }
  }
  const base: Record<string, unknown> = {
    command: row.command,
    args,
  }
  if (env !== undefined) {
    base.env = env
  }
  try {
    const extra = JSON.parse(row.extraText) as unknown
    if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
      for (const [k, v] of Object.entries(extra)) {
        if (!(k in base)) {
          base[k] = v
        }
      }
    }
  } catch {
    /* ignore bad extra */
  }
  return base
}

export function buildMcpRows(parsedObj: Record<string, unknown> | null): McpRow[] {
  if (!parsedObj) {
    return []
  }
  const raw = parsedObj.mcpServers
  if (!isMcpServers(raw)) {
    return []
  }
  return Object.entries(raw).map(([name, srv]) => {
    if (srv && typeof srv === 'object' && !Array.isArray(srv)) {
      return mcpServerToRow(name, srv as Record<string, unknown>)
    }
    return mcpServerToRow(name, {})
  })
}
