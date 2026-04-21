/** 服务端列表摘要用：仅解析简单 `key: value` 行 */

export function parseSimpleYamlLines(s: string): Record<string, string> {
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
      v = v.slice(1, -1)
    }
    if (k) {
      out[k] = v
    }
  }
  return out
}

export function extractMdSummary(
  content: string,
  fallbackName: string,
): { displayName: string; descriptionPreview: string } {
  const slice = content.length > 14_000 ? content.slice(0, 14_000) : content
  const m = slice.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/)
  if (m) {
    const data = parseSimpleYamlLines(m[1])
    const displayName = (data.name || data.title || fallbackName).trim() || fallbackName
    const desc = (data.description || '').trim().replace(/\s+/g, ' ')
    return {
      displayName,
      descriptionPreview: desc.length > 200 ? `${desc.slice(0, 200)}…` : desc,
    }
  }
  const h = slice.match(/^#\s+(.+)$/m)
  const displayName = h ? h[1].trim() : fallbackName
  const body = slice.replace(/^---[\s\S]*?---\s*/, '')
  const first = body
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0 && !l.startsWith('#')) ?? ''
  const descriptionPreview =
    first.length > 200 ? `${first.slice(0, 200)}…` : first
  return { displayName, descriptionPreview }
}
