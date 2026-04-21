import { Card, Col, Row, Space, Typography } from 'antd'

const { Paragraph, Title, Text } = Typography

export type ClaudePortalHubProps = {
  onOpenHomeJson: () => void
  onOpenClaudeDir: () => void
}

export function ClaudePortalHub(props: ClaudePortalHubProps) {
  const { onOpenHomeJson, onOpenClaudeDir } = props
  return (
    <div style={{ maxWidth: 920, margin: '0 auto', padding: '24px 16px' }}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <div>
          <Title level={3} style={{ marginBottom: 8 }}>
            选择工作区
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            以两个常见来源组织本页：主目录下的全局 JSON，以及 Claude Code 使用的{' '}
            <Text code>~/.claude</Text> 目录。点选其一后，左侧为目录树，右侧为说明与编辑区。
          </Paragraph>
        </div>
        <Row gutter={[20, 20]}>
          <Col xs={24} md={12}>
            <Card
              hoverable
              title="① 主目录 ~/.claude.json"
              onClick={onOpenHomeJson}
              styles={{ body: { minHeight: 160 } }}
            >
              <Paragraph>
                与 <Text code>.claude/</Text> 文件夹<strong>同级</strong>，用于部分工具的全局 JSON 配置。
              </Paragraph>
              <Text type="secondary">点击以此文件为中心进入编辑</Text>
            </Card>
          </Col>
          <Col xs={24} md={12}>
            <Card
              hoverable
              title="② Claude Code 目录 ~/.claude/"
              onClick={onOpenClaudeDir}
              styles={{ body: { minHeight: 160 } }}
            >
              <Paragraph>
                含 <Text code>settings.json</Text>、<Text code>skills/</Text>、<Text code>agents/</Text> 等；树中
                <Text strong> ⭐ </Text>
                为常用核心路径。
              </Paragraph>
              <Text type="secondary">点击浏览目录并编辑其中文件</Text>
            </Card>
          </Col>
        </Row>
      </Space>
    </div>
  )
}
