/** 解析 / 生成 SKILL.md、Agent .md 常见的 YAML frontmatter（仅支持简单 `key: value` 行） */

export type ParsedMarkdownDocument = {
  /** 简单解析得到的键值（不含多行复杂 YAML） */
  data: Record<string, string>
  /** frontmatter 之后正文 */
  body: string
  /** 两个 --- 之间的原始文本，供高级模式原样写回 */
  rawYaml: string
  /** 是否识别到完整 frontmatter 块 */
  hasFrontmatter: boolean
}

function parseSimpleYamlLines(s: string): Record<string, string> {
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

export function parseFrontMatter(md: string): ParsedMarkdownDocument {
  const text = md.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
  const m = text.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)([\s\S]*)$/)
  if (!m) {
    return { data: {}, body: text, rawYaml: '', hasFrontmatter: false }
  }
  const rawYaml = m[1].trim()
  const body = m[2]
  return {
    data: parseSimpleYamlLines(rawYaml),
    body,
    rawYaml,
    hasFrontmatter: true,
  }
}

function serializeSimpleYaml(data: Record<string, string>): string {
  return Object.entries(data)
    .filter(([, v]) => v.trim().length > 0)
    .map(([k, v]) => {
      const needsQuote = /[\n:#]/.test(v) || v !== v.trim() || v === ''
      return `${k}: ${needsQuote ? JSON.stringify(v) : v}`
    })
    .join('\n')
}

/**
 * @param rawYamlOverride 非 null 时表示「高级模式」：中间块用该字符串，忽略 data
 */
export function buildMarkdownWithFrontMatter(
  rawYamlOverride: string | null,
  data: Record<string, string>,
  body: string,
): string {
  const b = body.replace(/^\n+/, '')
  if (rawYamlOverride !== null) {
    const y = rawYamlOverride.trim()
    if (y.length === 0) {
      return b.endsWith('\n') ? b : `${b}\n`
    }
    return `---\n${y}\n---\n\n${b}`
  }
  const y = serializeSimpleYaml(data)
  if (y.length === 0) {
    return b.endsWith('\n') ? b : `${b}\n`
  }
  return `---\n${y}\n---\n\n${b}`
}
