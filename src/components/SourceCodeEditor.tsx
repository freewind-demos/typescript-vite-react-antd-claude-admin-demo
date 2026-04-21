import { lazy, Suspense, useMemo } from 'react'
import { Spin } from 'antd'

const MonacoEditor = lazy(async () => {
  const mod = await import('@monaco-editor/react')
  return { default: mod.default }
})

/** 根据路径/文件名推断 Monaco language id */
export function inferMonacoLanguage(fileNameOrPath: string): string {
  const base = (fileNameOrPath.split(/[/\\]/).pop() ?? fileNameOrPath).toLowerCase()
  if (base.endsWith('.md') || base.endsWith('.mdx')) {
    return 'markdown'
  }
  if (base.endsWith('.json') || base.endsWith('.jsonc')) {
    return 'json'
  }
  if (base.endsWith('.toml')) {
    return 'toml'
  }
  if (base.endsWith('.yaml') || base.endsWith('.yml')) {
    return 'yaml'
  }
  if (base.endsWith('.tsx')) {
    return 'typescript'
  }
  if (base.endsWith('.ts')) {
    return 'typescript'
  }
  if (base.endsWith('.jsx')) {
    return 'javascript'
  }
  if (base.endsWith('.js') || base.endsWith('.mjs') || base.endsWith('.cjs')) {
    return 'javascript'
  }
  if (base.endsWith('.css')) {
    return 'css'
  }
  if (base.endsWith('.html') || base.endsWith('.htm')) {
    return 'html'
  }
  if (base.endsWith('.xml')) {
    return 'xml'
  }
  if (base.endsWith('.sh') || base.endsWith('.bash') || base.endsWith('.zsh')) {
    return 'shell'
  }
  if (base.endsWith('.py')) {
    return 'python'
  }
  if (base.endsWith('.rs')) {
    return 'rust'
  }
  if (base.endsWith('.go')) {
    return 'go'
  }
  if (base.endsWith('.sql')) {
    return 'sql'
  }
  if (base.endsWith('.graphql') || base.endsWith('.gql')) {
    return 'graphql'
  }
  return 'plaintext'
}

export type SourceCodeEditorProps = {
  /** 用于推断语法高亮（取路径最后一段即可） */
  fileNameOrPath: string
  value: string
  onChange: (next: string) => void
  /** 强制指定语言，覆盖路径推断 */
  language?: string
  height?: number | string
  readOnly?: boolean
}

export function SourceCodeEditor(props: SourceCodeEditorProps) {
  const { fileNameOrPath, value, onChange, language: languageOverride, height = 480, readOnly } = props

  const language = useMemo(() => {
    if (languageOverride) {
      return languageOverride
    }
    return inferMonacoLanguage(fileNameOrPath)
  }, [fileNameOrPath, languageOverride])

  const h = typeof height === 'number' ? `${height}px` : height
  const fillParent = typeof height === 'string' && height.trim() === '100%'

  const monacoHeight = fillParent ? '100%' : h

  return (
    <div
      style={{
        border: '1px solid #d9d9d9',
        borderRadius: 6,
        overflow: 'hidden',
        background: '#fff',
        ...(fillParent
          ? { flex: 1, minHeight: 0, height: '100%', display: 'flex', flexDirection: 'column' }
          : {}),
      }}
    >
      <div style={fillParent ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } : undefined}>
        <Suspense
          fallback={
            <div
              style={{
                height: monacoHeight,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Spin tip="加载编辑器…" />
            </div>
          }
        >
          <MonacoEditor
            height={monacoHeight}
            language={language}
            value={value}
            onChange={(v) => onChange(v ?? '')}
            theme="vs"
            loading={
              <div
                style={{
                  height: monacoHeight,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Spin />
              </div>
            }
            options={{
              minimap: { enabled: false },
              fontSize: 13,
              tabSize: 2,
              wordWrap: 'on',
              scrollBeyondLastLine: false,
              automaticLayout: true,
              readOnly: readOnly ?? false,
              renderLineHighlight: 'line',
              folding: true,
              lineNumbers: 'on',
            }}
          />
        </Suspense>
      </div>
    </div>
  )
}
