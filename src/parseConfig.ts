export function tryParseJson(text: string): {
  ok: true
  value: Record<string, unknown>
} | {
  ok: false
  message: string
} {
  try {
    const v = JSON.parse(text) as unknown
    if (v === null || typeof v !== 'object' || Array.isArray(v)) {
      return { ok: false, message: '根节点必须是 JSON 对象（{}），不能是数组或 null。' }
    }
    return { ok: true, value: v as Record<string, unknown> }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { ok: false, message: msg }
  }
}

export function formatJson(text: string): string {
  const r = tryParseJson(text)
  if (!r.ok) {
    throw new Error(r.message)
  }
  return JSON.stringify(r.value, null, 2)
}

export function isMcpServers(
  v: unknown,
): v is Record<string, Record<string, unknown>> {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) {
    return false
  }
  return true
}
