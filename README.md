# Claude Admin Demo

## 简介

这是一个在本地浏览器中运行的配置管理页面，用 **Vite + TypeScript + React + Ant Design** 搭建。你可以通过系统文件对话框选择本机上的 Claude 相关 JSON 配置文件（例如 Claude Desktop 的 MCP 配置或 Claude Code 的 `settings.json`），在多个 Tab 中查看、编辑并保存，而无需手写路径到地址栏。

受浏览器安全模型限制，页面**不能**自动扫描 `~` 或「应用支持」目录，必须你主动点「打开」并选中文件；支持 File System Access API 的浏览器可在首次授权后把内容写回原文件。

## 快速开始

### 环境要求

- Node.js 18 或更高版本
- pnpm（本仓库按 freewind-demos 惯例使用 pnpm）

### 运行

```bash
cd typescript-vite-react-antd-claude-admin-demo
pnpm install
pnpm dev
```

开发服务器会绑定 `--host` 并 `--open` 打开浏览器。

### 构建静态资源

```bash
pnpm run build
pnpm run preview
```

## 概念讲解

### 第一部分：四个 Tab 各自做什么

**工作台**里可以打开 JSON、保存、格式化，并列出 macOS 上常见的配置文件路径（仅供复制，仍需用「打开」选文件）。

**MCP 服务**专门处理根对象里的 `mcpServers`：以表格列出每个服务名、`command`、`args`，支持新增、编辑、删除。若当前 JSON 里没有 `mcpServers`（常见于只含 Claude Code 其它字段的 `settings.json`），可以一键插入空对象再编辑。

**其余顶层配置**会把除 `mcpServers` 以外的每个顶层键放在折叠面板里，用文本框展示该键对应的 JSON；在输入框失焦时会尝试解析并写回整份配置。也可以在这里新增或删除顶层键。

**完整 JSON**提供整份文件的纯文本编辑，适合快速改结构或处理 MCP Tab 未覆盖的字段。

### 第二部分：保存行为

若通过支持 File System Access API 的「打开」选中了文件，浏览器会持有文件句柄，保存时优先写回同一文件。若使用隐藏的 `<input type="file">` 打开，或环境不支持句柄，保存时会弹出「另存为」或使用浏览器下载一个 JSON 文件，由你自行覆盖原文件。

## 完整示例

下面是一段与 Claude Desktop 类似的 `mcpServers` 片段，可在「完整 JSON」里粘贴后切换到 **MCP 服务** Tab 查看表格效果：

```json
{
  "mcpServers": {
    "demo": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/tmp"]
    }
  }
}
```

Claude Code 的 `settings.json` 往往没有 `mcpServers`，此时 **MCP 服务** Tab 会提示你添加空对象；其它字段则在 **其余顶层配置** 中按键编辑。

## 注意事项

- 编辑前请自行备份原配置文件。
- 根节点必须是 JSON **对象** `{ ... }`，不能是数组。
- 样式仅使用 Ant Design 组件与内联 `style`（如等宽字体），未引入额外 CSS 框架。

## 完整讲解（中文）

这个 Demo 解决的是：Claude 的配置分散在 JSON 里，尤其是 Desktop 的 MCP 块又长又难手写。把它做成网页后，你在本机 `pnpm dev` 打开页面，用「打开」选中 `claude_desktop_config.json` 或 `settings.json`，先在工作台确认解析无误，再到 MCP Tab 管服务器条目，其余键用折叠面板或全文 JSON 改。保存时尽量写回原路径；若浏览器不允许，就下载新文件再手动替换。整个过程不依赖后端，数据不会上传到任何服务器，只在你的浏览器与磁盘之间流转。
