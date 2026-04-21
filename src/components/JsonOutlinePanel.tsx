import { Alert, Table, Tag, Typography } from 'antd'
import { tryParseJson } from '../parseConfig'
import { outlineHintForKey, typeExampleSnippet } from '../settings/scalarFieldMeta'

const { Text } = Typography

function typeTag(v: unknown): string {
  if (v === null) {
    return 'null'
  }
  if (Array.isArray(v)) {
    return `array(${v.length})`
  }
  return typeof v
}

/**
 * 通用 JSON 结构化概览（顶层键与类型），非 settings 专用模型。
 * 增加「说明」「示例」列：已知键用内置文案，其余用类型占位示例。
 */
export function JsonOutlinePanel(props: { jsonText: string }) {
  const parsed = tryParseJson(props.jsonText)
  if (!parsed.ok) {
    return <Alert type="warning" showIcon message="不是合法 JSON" description={parsed.message} />
  }
  const root = parsed.value
  if (root === null || typeof root !== 'object' || Array.isArray(root)) {
    return <Alert type="info" showIcon message="根节点不是 JSON 对象" description="结构化视图仅适用于对象根 `{}`。" />
  }
  const entries = Object.entries(root as Record<string, unknown>)
  if (entries.length === 0) {
    return <Text type="secondary">（空对象）</Text>
  }

  const dataSource = entries.map(([k, v]) => {
    const hint = outlineHintForKey(k)
    return {
      key: k,
      type: typeTag(v),
      zh: hint.zh,
      example: hint.example !== '—' ? hint.example : typeExampleSnippet(v),
    }
  })

  return (
    <Table
      size="small"
      pagination={false}
      rowKey="key"
      scroll={{ x: 880 }}
      dataSource={dataSource}
      columns={[
        {
          title: '键',
          dataIndex: 'key',
          width: 160,
          fixed: 'left',
          render: (k: string) => <Text code>{k}</Text>,
        },
        {
          title: '类型',
          dataIndex: 'type',
          width: 100,
          render: (t: string) => <Tag>{t}</Tag>,
        },
        {
          title: '说明',
          dataIndex: 'zh',
          ellipsis: true,
          render: (zh: string) => (
            <Text type="secondary" style={{ fontSize: 13 }}>
              {zh}
            </Text>
          ),
        },
        {
          title: '示例',
          dataIndex: 'example',
          width: 220,
          render: (ex: string) => (
            <Text code style={{ fontSize: 12, wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
              {ex}
            </Text>
          ),
        },
      ]}
    />
  )
}
