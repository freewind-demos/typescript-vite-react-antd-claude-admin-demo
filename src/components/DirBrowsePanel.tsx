import { Card, Typography } from 'antd'
import { docsForHomeAgentPath } from '../agentOfficialDocs'
import { docLinksForClaudeBrowseRel } from '../claudeOfficialDocs'
import { describeClaudePath } from '../claudePathKnowledge'
import { homeAgentDisplayPath, isHomeAgentFsTreePath, parseHomeAgentRootTreeKey } from '../homeAgentPaths'
import { DocLinkBar } from './DocLinkBar'

const { Paragraph, Text } = Typography

function tildePath(abs: string, home: string | null): string {
  if (!home) {
    return abs
  }
  const h = home.endsWith('/') ? home.slice(0, -1) : home
  const a = abs.endsWith('/') ? abs.slice(0, -1) : abs
  if (a === h) {
    return '~'
  }
  const p = h + '/'
  if (a.startsWith(p)) {
    return '~/' + a.slice(p.length)
  }
  return abs
}

/**
 * 左侧点到「无专用嵌入面板」的目录时，展示路径与静态说明。
 */
export function DirBrowsePanel(props: {
  dirKey: string
  home: string | null
  claudeDir: string | null
}) {
  const { dirKey, home, claudeDir } = props

  let absPath = ''
  let title = dirKey
  let detail = '在左侧树中展开子项；本目录无单独管理面板。'

  if (dirKey === '__tree_dir_claude__' && claudeDir) {
    absPath = claudeDir
    title = '~/.claude'
    const d = describeClaudePath('', true)
    detail = d.detail || 'Claude Code 配置根目录。'
  } else if (parseHomeAgentRootTreeKey(dirKey)) {
    const rel = parseHomeAgentRootTreeKey(dirKey)
    title = rel ? homeAgentDisplayPath(rel) : dirKey
    absPath = home && rel ? `${home}/${rel}` : ''
    detail = '常见工具配置目录；树内文件在右侧以纯文本打开。'
  } else if (home && isHomeAgentFsTreePath(dirKey)) {
    absPath = `${home}/${dirKey.replace(/^\/+/, '')}`
    title = homeAgentDisplayPath(dirKey)
    detail = '该目录属于其它 Agent / CLI 的全局配置树；可继续展开子项，或在右侧直接查看文件内容。'
  } else if (claudeDir && !dirKey.startsWith('__')) {
    const rel = dirKey.replace(/\\/g, '/').replace(/^\/+/, '')
    absPath = `${claudeDir.replace(/\/$/, '')}/${rel}`
    title = tildePath(absPath, home)
    const d = describeClaudePath(rel, true)
    detail = d.detail || `目录「${rel}」。`
  }

  const docRel =
    dirKey === '__tree_dir_claude__' && claudeDir
      ? ''
      : isHomeAgentFsTreePath(dirKey)
        ? dirKey.replace(/\\/g, '/').replace(/^\/+/, '')
      : claudeDir && !dirKey.startsWith('__')
        ? dirKey.replace(/\\/g, '/').replace(/^\/+/, '')
        : null
  const docItems =
    docRel === null
      ? []
      : isHomeAgentFsTreePath(docRel)
        ? docsForHomeAgentPath(docRel, true)
        : docLinksForClaudeBrowseRel(docRel)

  return (
    <Card size="small" title={title}>
      {absPath ? (
        <Paragraph copyable={{ text: absPath }} style={{ marginBottom: 12 }}>
          <Text type="secondary">路径：</Text> <Text code>{tildePath(absPath, home)}</Text>
        </Paragraph>
      ) : null}
      <Paragraph style={{ marginBottom: docItems.length ? 8 : 0 }}>{detail}</Paragraph>
      {docItems.length ? <DocLinkBar items={docItems} /> : null}
    </Card>
  )
}
