/**
 * 本仓库默认前端开发端口（五位数，避免与常见 5173 冲突）。
 * 覆盖：启动前设置环境变量 `VITE_DEV_PORT`（正整数即可）。
 */
const DEFAULT_FIVE_DIGIT = 46_283

function parsePort(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === '') {
    return null
  }
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 1 || n > 65_535) {
    return null
  }
  return Math.floor(n)
}

export function viteDevPort(): number {
  return parsePort(process.env.VITE_DEV_PORT) ?? DEFAULT_FIVE_DIGIT
}
