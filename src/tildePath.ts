/** 将绝对路径转为以 `~` 表示的展示路径（无法匹配 home 时原样返回） */
export function shortTildePath(absolutePath: string, home: string | null): string {
  if (!home) {
    return absolutePath
  }
  const h = home.endsWith('/') ? home.slice(0, -1) : home
  if (absolutePath === h) {
    return '~'
  }
  const p = `${h}/`
  if (absolutePath.startsWith(p)) {
    return `~/${absolutePath.slice(p.length)}`
  }
  return absolutePath
}
