import type { CSSProperties } from 'react'
import { Typography } from 'antd'
import type { DocLinkItem } from '../claudeOfficialDocs'

const { Link, Text } = Typography

export type { DocLinkItem }

export type DocLinkBarProps = {
  items: DocLinkItem[]
  /** 前缀文案，默认「官方文档：」 */
  prefix?: string
  style?: CSSProperties
}

/** 行内官方文档链接（新标签页打开） */
export function DocLinkBar(props: DocLinkBarProps) {
  const { items, prefix = '官方文档：', style } = props
  if (items.length === 0) {
    return null
  }
  return (
    <div style={{ fontSize: 13, lineHeight: 1.65, ...style }}>
      <Text type="secondary">{prefix}</Text>
      {items.map((it, i) => (
        <span key={it.href}>
          {i > 0 ? <Text type="secondary"> · </Text> : null}
          <Link href={it.href} target="_blank" rel="noopener noreferrer">
            {it.label}
          </Link>
        </span>
      ))}
    </div>
  )
}
