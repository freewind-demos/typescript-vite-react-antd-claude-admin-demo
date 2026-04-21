import { spawn } from 'node:child_process'

export type ClaudeCliAction = 'plugin-install' | 'plugin-list' | 'skill-list' | 'skill-install'

function isSafePluginInstallTarget(target: string): boolean {
  const t = target.trim()
  if (t.length < 3 || t.length > 512) {
    return false
  }
  if (/^https:\/\//i.test(t)) {
    return !/\s/.test(t)
  }
  // npm 风格包名或 scoped
  if (/^@[a-zA-Z0-9][a-zA-Z0-9-]*\/[a-zA-Z0-9@._/-]+$/.test(t)) {
    return true
  }
  if (/^[a-zA-Z][a-zA-Z0-9@._-]*$/.test(t)) {
    return true
  }
  return false
}

function buildArgv(action: ClaudeCliAction, target?: string): string[] {
  switch (action) {
    case 'plugin-install':
      return ['plugin', 'install', target!]
    case 'plugin-list':
      return ['plugin', 'list']
    case 'skill-list':
      return ['skill', 'list']
    case 'skill-install':
      return ['skill', 'install', target!]
    default:
      return []
  }
}

/**
 * 尝试调用本机 `claude`，失败则 `npx @anthropic-ai/claude-code`；仅用于白名单子命令。
 */
export async function runClaudeCodeAllowlisted(
  homedir: string,
  action: ClaudeCliAction,
  target?: string,
): Promise<{ argvUsed: string[]; code: number; stdout: string; stderr: string }> {
  if (action === 'plugin-install' || action === 'skill-install') {
    if (!target || !isSafePluginInstallTarget(target)) {
      throw new Error('非法安装目标：请使用 https://… URL 或 npm 包名（可含 @scope/）')
    }
  }
  const argv = buildArgv(action, target)
  const timeoutMs = 180_000

  const tryOnce = (cmd: string, args: string[]) =>
    new Promise<{ code: number; stdout: string; stderr: string }>((resolve, reject) => {
      const child = spawn(cmd, args, {
        cwd: homedir,
        shell: false,
        env: { ...process.env, FORCE_COLOR: '0' },
      })
      let stdout = ''
      let stderr = ''
      const timer = setTimeout(() => {
        child.kill('SIGTERM')
        reject(new Error(`命令超时（>${timeoutMs / 1000}s）：${cmd} ${args.join(' ')}`))
      }, timeoutMs)
      child.stdout?.on('data', (d: Buffer) => {
        stdout += d.toString('utf8')
      })
      child.stderr?.on('data', (d: Buffer) => {
        stderr += d.toString('utf8')
      })
      child.on('error', (e) => {
        clearTimeout(timer)
        reject(e)
      })
      child.on('close', (code) => {
        clearTimeout(timer)
        resolve({ code: code ?? 1, stdout, stderr })
      })
    })

  const attempts: { cmd: string; args: string[] }[] = [
    { cmd: 'claude', args: argv },
    { cmd: 'npx', args: ['-y', '@anthropic-ai/claude-code', ...argv] },
  ]

  let lastErr: unknown
  for (const a of attempts) {
    try {
      const r = await tryOnce(a.cmd, a.args)
      return { argvUsed: [a.cmd, ...a.args], ...r }
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr instanceof Error
    ? lastErr
    : new Error(`无法执行 Claude CLI：${String(lastErr)}（请确认已安装 claude 或可用 npx）`)
}
