import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Dropdown,
  Form,
  Input,
  Layout,
  Modal,
  Space,
  Spin,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd'
import type { MenuProps } from 'antd'
import {
  checkApiHealth,
  deleteClaudeFsPath,
  deleteHomeAgentFsPath,
  fetchFileByPath,
  fetchPreset,
  fetchPresets,
  readClaudeFsFile,
  readHomeAgentFsFile,
  saveFileToServer,
  writeClaudeFsFile,
  writeHomeAgentFsFile,
  type PresetInfo,
  type ReadFileResponse,
} from './configApi'
import { ClaudeFileTreeSider } from './components/ClaudeFileTreeSider'
import { ClaudeGenericFilePanel } from './components/ClaudeGenericFilePanel'
import { HandledPathGuidePanel } from './components/HandledPathGuidePanel'
import { FileSamplePanel } from './components/FileSamplePanel'
import { DirBrowsePanel } from './components/DirBrowsePanel'
import { JsonOutlinePanel } from './components/JsonOutlinePanel'
import { SettingsVisualEditor } from './components/SettingsVisualEditor'
import { SpecialDirGuidePanel } from './components/SpecialDirGuidePanel'
import { SourceCodeEditor } from './components/SourceCodeEditor'
import { openJsonWithPicker, saveJson } from './fileAccess'
import { formatJson, tryParseJson } from './parseConfig'
import { shortTildePath } from './tildePath'
import { clearStoredWorkspace, readStoredWorkspace, writeStoredWorkspace } from './workspaceStorage'
import { homeAgentDisplayPath, isHomeAgentFsTreePath, parseHomeAgentRootTreeKey } from './homeAgentPaths'
import { isTreePlaceholderKey } from './tree/apiTreeToDataNodes'
import { workspaceTreeHandledKind } from './workspaceHandledPaths'
import { WORKSPACE_TREE_CLAUDE_DIR_KEY, WORKSPACE_TREE_HOME_JSON_KEY } from './workspaceTreeKeys'

type GenericFileState =
  | {
      mode: 'claude-fs'
      relativePath: string
      absolutePath: string
      content: string
      baseline: string
    }
  | {
      mode: 'home-json'
      absolutePath: string
      content: string
      baseline: string
    }
  | {
      mode: 'home-agent-fs'
      homeRelativePath: string
      absolutePath: string
      content: string
      baseline: string
    }

const { Header, Content, Sider } = Layout
const { Paragraph, Text } = Typography

const DEFAULT_TEXT = '{\n  \n}'

const FILE_TREE_WIDTH_LS = 'claude-admin-file-tree-width'
const FILE_TREE_WIDTH_MIN = 200
const FILE_TREE_WIDTH_MAX = 560

function readInitialFileTreeWidth(): number {
  try {
    const n = Number(localStorage.getItem(FILE_TREE_WIDTH_LS))
    if (Number.isFinite(n)) {
      return Math.min(FILE_TREE_WIDTH_MAX, Math.max(FILE_TREE_WIDTH_MIN, Math.round(n)))
    }
  } catch {
    /* ignore */
  }
  return 288
}

function hasStoredWorkspaceBoot(): boolean {
  return readStoredWorkspace() !== null
}

export function App() {
  const [jsonText, setJsonText] = useState(DEFAULT_TEXT)
  const [fileName, setFileName] = useState<string | null>(null)
  const [fileHandle, setFileHandle] = useState<FileSystemFileHandle | undefined>(undefined)
  const [serverAbsolutePath, setServerAbsolutePath] = useState<string | null>(null)
  const [serverPresetId, setServerPresetId] = useState<string | null>(null)
  const [apiOnline, setApiOnline] = useState(false)
  const [presets, setPresets] = useState<PresetInfo[]>([])
  const [customPath, setCustomPath] = useState('')
  /** 启动页路径输入；有本机预设时会自动填入默认绝对路径 */
  const [splashPathInput, setSplashPathInput] = useState('')
  const hiddenInputRef = useRef<HTMLInputElement>(null)
  const autoTabTreeKeyRef = useRef<string | null>(null)
  /** 主区：空闲 / 编辑文件 / 浏览目录 */
  const [browseMode, setBrowseMode] = useState<'idle' | 'file' | 'dir'>('idle')
  const [mainFileTab, setMainFileTab] = useState<'guide' | 'source' | 'structured' | 'sample'>('source')
  const [dirRouteKey, setDirRouteKey] = useState<string | null>(null)
  const [workspaceHome, setWorkspaceHome] = useState<string | null>(null)
  const [workspaceClaudeDir, setWorkspaceClaudeDir] = useState<string | null>(null)
  const [workbenchOpen, setWorkbenchOpen] = useState(false)
  /** 与磁盘/上次保存对齐的 JSON 文本，用于判断「未保存」 */
  const [baselineJsonText, setBaselineJsonText] = useState(DEFAULT_TEXT)
  /** true = 仅显示启动页，点「开始」后再进入主界面 */
  const [splash, setSplash] = useState(() => !hasStoredWorkspaceBoot())
  /** 有本地记录且正在从磁盘恢复配置时 */
  const [workspaceBootstrapPending, setWorkspaceBootstrapPending] = useState(
    () => hasStoredWorkspaceBoot(),
  )
  const defaultSplashPathPrimedRef = useRef(false)

  /** 左侧树当前选中：~/.claude 下为相对路径；~/.claude.json 为 WORKSPACE_TREE_HOME_JSON_KEY */
  const [treeSelectedKey, setTreeSelectedKey] = useState<string | null>(null)
  const [treeRefreshKey, setTreeRefreshKey] = useState(0)
  const [genericFile, setGenericFile] = useState<GenericFileState | null>(null)

  const [fileTreeCollapsed, setFileTreeCollapsed] = useState(false)
  const [fileTreeWidth, setFileTreeWidth] = useState(readInitialFileTreeWidth)
  const fileTreeResizeRef = useRef<{ startX: number; startW: number } | null>(null)

  const [addKeyOpen, setAddKeyOpen] = useState(false)
  const [addKeyForm] = Form.useForm<{ key: string; value: string }>()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      let ok = false
      for (let i = 0; i < 12; i++) {
        ok = await checkApiHealth()
        if (ok || cancelled) {
          break
        }
        await new Promise((r) => setTimeout(r, 200))
      }
      if (cancelled) {
        return
      }
      setApiOnline(ok)
      if (!ok) {
        return
      }
      try {
        const list = await fetchPresets()
        if (!cancelled) {
          setPresets(list)
        }
      } catch {
        if (!cancelled) {
          setPresets([])
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const parsed = useMemo(() => tryParseJson(jsonText), [jsonText])

  const parsedObj = parsed.ok ? parsed.value : null

  const configDirty = useMemo(() => {
    if (!parsed.ok) {
      return false
    }
    return jsonText !== baselineJsonText
  }, [parsed.ok, jsonText, baselineJsonText])

  const genericDirty = useMemo(() => {
    if (!genericFile) {
      return false
    }
    return genericFile.content !== genericFile.baseline
  }, [genericFile])

  const hasUnsavedTreeSwitch = configDirty || genericDirty

  const doOpenTreePath = useCallback(async (rel: string) => {
    try {
      if (isTreePlaceholderKey(rel)) {
        return
      }
      if (rel === WORKSPACE_TREE_HOME_JSON_KEY) {
        const r = await fetchPreset('global-claude-json')
        setGenericFile({
          mode: 'home-json',
          absolutePath: r.path,
          content: r.exists ? r.content : '',
          baseline: r.exists ? r.content : '',
        })
        setTreeSelectedKey(WORKSPACE_TREE_HOME_JSON_KEY)
        return
      }
      if (isHomeAgentFsTreePath(rel)) {
        const r = await readHomeAgentFsFile(rel)
        setGenericFile({
          mode: 'home-agent-fs',
          homeRelativePath: rel,
          absolutePath: r.absolutePath,
          content: r.content,
          baseline: r.content,
        })
        setTreeSelectedKey(rel)
        return
      }
      if (rel === 'settings.json') {
        const r = await readClaudeFsFile(rel)
        setJsonText(r.content)
        setBaselineJsonText(r.content)
        setFileName('settings.json')
        setFileHandle(undefined)
        setServerAbsolutePath(r.absolutePath)
        setServerPresetId(null)
        setGenericFile(null)
        setTreeSelectedKey(rel)
        return
      }
      const r = await readClaudeFsFile(rel)
      setGenericFile({
        mode: 'claude-fs',
        relativePath: rel,
        absolutePath: r.absolutePath,
        content: r.content,
        baseline: r.content,
      })
      setTreeSelectedKey(rel)
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    }
  }, [])

  const handleTreeSelect = useCallback(
    (key: string, isLeaf: boolean) => {
      const apply = () => {
        setTreeSelectedKey(key)
        if (isLeaf) {
          setBrowseMode('file')
          setMainFileTab('source')
          void doOpenTreePath(key)
        } else {
          setJsonText(DEFAULT_TEXT)
          setBaselineJsonText(DEFAULT_TEXT)
          setFileName(null)
          setFileHandle(undefined)
          setServerAbsolutePath(null)
          setServerPresetId(null)
          setGenericFile(null)
          setBrowseMode('dir')
          setDirRouteKey(key)
        }
      }
      if (!hasUnsavedTreeSwitch) {
        apply()
        return
      }
      Modal.confirm({
        title: '未保存的修改将丢失',
        content: '确定放弃当前修改并打开所选项？',
        okText: '放弃并打开',
        cancelText: '取消',
        onOk: apply,
      })
    },
    [doOpenTreePath, hasUnsavedTreeSwitch],
  )

  const onWorkspaceMeta = useCallback((m: { home: string; claudeDir: string }) => {
    setWorkspaceHome(m.home)
    setWorkspaceClaudeDir(m.claudeDir)
  }, [])

  const onWorkspaceTreeNodeDeleted = useCallback(
    (deletedKey: string) => {
      setTreeRefreshKey((k) => k + 1)
      const under = (p: string | null) =>
        p !== null && p.length > 0 && (p === deletedKey || p.startsWith(`${deletedKey}/`))

      setGenericFile((gf) => {
        if (!gf) {
          return null
        }
        if (gf.mode === 'claude-fs' && under(gf.relativePath)) {
          return null
        }
        if (gf.mode === 'home-agent-fs' && under(gf.homeRelativePath)) {
          return null
        }
        return gf
      })

      if (under(treeSelectedKey) || under(dirRouteKey)) {
        setTreeSelectedKey(null)
        setBrowseMode('idle')
        setDirRouteKey(null)
        setFileName(null)
        setServerAbsolutePath(null)
        setServerPresetId(null)
        setJsonText(DEFAULT_TEXT)
        setBaselineJsonText(DEFAULT_TEXT)
      }
    },
    [treeSelectedKey, dirRouteKey],
  )

  const onFileTreeResizePointerDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      fileTreeResizeRef.current = { startX: e.clientX, startW: fileTreeWidth }
      let lastW = fileTreeWidth
      const onMove = (ev: MouseEvent) => {
        const o = fileTreeResizeRef.current
        if (!o) {
          return
        }
        const delta = ev.clientX - o.startX
        lastW = Math.min(FILE_TREE_WIDTH_MAX, Math.max(FILE_TREE_WIDTH_MIN, o.startW + delta))
        setFileTreeWidth(lastW)
      }
      const onUp = () => {
        fileTreeResizeRef.current = null
        document.removeEventListener('mousemove', onMove)
        document.removeEventListener('mouseup', onUp)
        try {
          localStorage.setItem(FILE_TREE_WIDTH_LS, String(lastW))
        } catch {
          /* ignore */
        }
      }
      document.addEventListener('mousemove', onMove)
      document.addEventListener('mouseup', onUp)
    },
    [fileTreeWidth],
  )

  const mountLoadedConfig = useCallback(
    (
      r: ReadFileResponse,
      meta: { serverPresetId: string | null; treeSelectedKey: string | null },
    ) => {
      setJsonText(r.content)
      setBaselineJsonText(r.content)
      setFileName(r.path.split(/[/\\]/).pop() ?? r.path)
      setFileHandle(undefined)
      setServerAbsolutePath(r.path)
      setServerPresetId(meta.serverPresetId)
      setTreeSelectedKey(meta.treeSelectedKey)
      setGenericFile(null)
      setBrowseMode('file')
      setMainFileTab('source')
    },
    [],
  )

  useEffect(() => {
    if (!splash || defaultSplashPathPrimedRef.current) {
      return
    }
    const path = presets.find((p) => p.id === 'claude-code-settings')?.path
    if (!path) {
      return
    }
    defaultSplashPathPrimedRef.current = true
    setSplashPathInput(path)
  }, [splash, presets])

  useEffect(() => {
    if (splash || !workspaceBootstrapPending || !apiOnline) {
      return
    }
    let cancelled = false
    const entry = readStoredWorkspace()
    if (!entry) {
      setWorkspaceBootstrapPending(false)
      return
    }
    void (async () => {
      try {
        if (entry.kind === 'preset') {
          if (entry.presetId === 'global-claude-json') {
            const r = await fetchPreset('global-claude-json')
            if (cancelled) {
              return
            }
            setJsonText(DEFAULT_TEXT)
            setBaselineJsonText(DEFAULT_TEXT)
            setFileName(null)
            setFileHandle(undefined)
            setServerAbsolutePath(null)
            setServerPresetId('global-claude-json')
            setGenericFile({
              mode: 'home-json',
              absolutePath: r.path,
              content: r.exists ? r.content : '',
              baseline: r.exists ? r.content : '',
            })
            setTreeSelectedKey(WORKSPACE_TREE_HOME_JSON_KEY)
            setBrowseMode('file')
            setMainFileTab('source')
          } else {
            const r = await fetchPreset(entry.presetId)
            if (cancelled) {
              return
            }
            mountLoadedConfig(r, {
              serverPresetId: entry.presetId,
              treeSelectedKey: entry.presetId === 'claude-code-settings' ? 'settings.json' : null,
            })
          }
        } else {
          const r = await fetchFileByPath(entry.absolutePath)
          if (cancelled) {
            return
          }
          const base = r.path.split(/[/\\]/).pop() ?? ''
          const isHomeClaudeJson = base === '.claude.json'
          if (isHomeClaudeJson) {
            setJsonText(DEFAULT_TEXT)
            setBaselineJsonText(DEFAULT_TEXT)
            setFileName(null)
            setFileHandle(undefined)
            setServerAbsolutePath(null)
            setServerPresetId(null)
            setGenericFile({
              mode: 'home-json',
              absolutePath: r.path,
              content: r.exists ? r.content : '',
              baseline: r.exists ? r.content : '',
            })
            setTreeSelectedKey(WORKSPACE_TREE_HOME_JSON_KEY)
            setBrowseMode('file')
            setMainFileTab('source')
          } else {
            mountLoadedConfig(r, {
              serverPresetId: null,
              treeSelectedKey: base === 'settings.json' ? 'settings.json' : null,
            })
          }
        }
        if (!cancelled) {
          setWorkspaceBootstrapPending(false)
          message.success('已恢复上次记住的配置文件。')
        }
      } catch (e) {
        if (cancelled) {
          return
        }
        clearStoredWorkspace()
        message.error(e instanceof Error ? e.message : String(e))
        setSplash(true)
        setWorkspaceBootstrapPending(false)
        defaultSplashPathPrimedRef.current = false
      }
    })()
    return () => {
      cancelled = true
    }
  }, [splash, workspaceBootstrapPending, apiOnline, mountLoadedConfig])

  const openFromHidden = useCallback(() => {
    hiddenInputRef.current?.click()
  }, [])

  const onHiddenChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) {
      return
    }
    const text = await file.text()
    setJsonText(text)
    setBaselineJsonText(text)
    setFileName(file.name)
    setFileHandle(undefined)
    setServerAbsolutePath(null)
    setServerPresetId(null)
    setTreeSelectedKey(null)
    setGenericFile(null)
    setBrowseMode('file')
    message.success(`已打开：${file.name}`)
  }, [])

  const onOpenClick = useCallback(async () => {
    const r = await openJsonWithPicker()
    if (!r) {
      openFromHidden()
      return
    }
    setJsonText(r.text)
    setBaselineJsonText(r.text)
    setFileName(r.name)
    setFileHandle(r.handle)
    setServerAbsolutePath(null)
    setServerPresetId(null)
    setTreeSelectedKey(null)
    setGenericFile(null)
    setBrowseMode('file')
    message.success(`已打开：${r.name}`)
  }, [openFromHidden])

  const loadFromPreset = useCallback(
    async (id: string) => {
      try {
        if (id === 'global-claude-json') {
          const r = await fetchPreset(id)
          setGenericFile({
            mode: 'home-json',
            absolutePath: r.path,
            content: r.exists ? r.content : '',
            baseline: r.exists ? r.content : '',
          })
          setTreeSelectedKey(WORKSPACE_TREE_HOME_JSON_KEY)
          setBrowseMode('file')
          setMainFileTab('source')
          message.success(
            r.exists ? '已在「Claude 文件」打开 ~/.claude.json。' : '本机尚无该文件，已打开空内容；保存将创建文件。',
          )
          return
        }
        const r = await fetchPreset(id)
        mountLoadedConfig(r, {
          serverPresetId: id,
          treeSelectedKey: id === 'claude-code-settings' ? 'settings.json' : null,
        })
        message.success(
          r.exists ? '已从本机通过后端加载。' : '本机尚无该文件，已载入空对象；保存将创建文件。',
        )
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e))
      }
    },
    [mountLoadedConfig],
  )

  const loadFromCustomPath = useCallback(async () => {
    const p = customPath.trim()
    if (p.length === 0) {
      message.error('请填写绝对路径。')
      return
    }
    try {
      const r = await fetchFileByPath(p)
      const base = r.path.split(/[/\\]/).pop() ?? ''
      const isHomeClaudeJson = base === '.claude.json'
      if (isHomeClaudeJson) {
        setJsonText(DEFAULT_TEXT)
        setBaselineJsonText(DEFAULT_TEXT)
        setFileName(null)
        setFileHandle(undefined)
        setServerAbsolutePath(null)
        setServerPresetId(null)
        setGenericFile({
          mode: 'home-json',
          absolutePath: r.path,
          content: r.exists ? r.content : '',
          baseline: r.exists ? r.content : '',
        })
        setTreeSelectedKey(WORKSPACE_TREE_HOME_JSON_KEY)
        setBrowseMode('file')
        setMainFileTab('source')
      } else {
        mountLoadedConfig(r, {
          serverPresetId: null,
          treeSelectedKey: base === 'settings.json' ? 'settings.json' : null,
        })
      }
      message.success(
        r.exists ? '已从本机通过后端加载。' : '文件不存在，已载入空对象；保存将创建文件。',
      )
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    }
  }, [customPath, mountLoadedConfig])

  const onSplashStart = useCallback(async () => {
    if (!apiOnline) {
      message.error('请先运行 pnpm dev，等待本机 API 连接成功后再点「开始」。')
      return
    }
    try {
      const typed = splashPathInput.trim()
      if (typed.length === 0) {
        const r = await fetchPreset('claude-code-settings')
        writeStoredWorkspace({ v: 1, kind: 'preset', presetId: 'claude-code-settings' })
        mountLoadedConfig(r, {
          serverPresetId: 'claude-code-settings',
          treeSelectedKey: 'settings.json',
        })
        message.success(
          r.exists
            ? '已打开默认 Claude Code settings.json。'
            : '本机尚无该文件，已打开空模板；保存即可创建。',
        )
      } else {
        const r = await fetchFileByPath(typed)
        writeStoredWorkspace({ v: 1, kind: 'path', absolutePath: r.path })
        const base = r.path.split(/[/\\]/).pop() ?? ''
        const isHomeClaudeJson = base === '.claude.json'
        if (isHomeClaudeJson) {
          setJsonText(DEFAULT_TEXT)
          setBaselineJsonText(DEFAULT_TEXT)
          setFileName(null)
          setFileHandle(undefined)
          setServerAbsolutePath(null)
          setServerPresetId(null)
          setGenericFile({
            mode: 'home-json',
            absolutePath: r.path,
            content: r.exists ? r.content : '',
            baseline: r.exists ? r.content : '',
          })
          setTreeSelectedKey(WORKSPACE_TREE_HOME_JSON_KEY)
          setBrowseMode('file')
          setMainFileTab('source')
        } else {
          mountLoadedConfig(r, {
            serverPresetId: null,
            treeSelectedKey: base === 'settings.json' ? 'settings.json' : null,
          })
        }
        message.success(
          r.exists ? '已按输入路径打开。' : '文件不存在，已载入空对象；保存将创建文件。',
        )
      }
      setSplash(false)
      setWorkspaceBootstrapPending(false)
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    }
  }, [apiOnline, splashPathInput, mountLoadedConfig])

  const onResetWorkspace = useCallback(() => {
    Modal.confirm({
      title: '回到开始页？',
      content:
        '将清除本浏览器记住的配置路径（不会删除磁盘上的文件）。当前未保存的修改会丢失。',
      okText: '确定',
      cancelText: '取消',
      onOk: () => {
        clearStoredWorkspace()
        setJsonText(DEFAULT_TEXT)
        setBaselineJsonText(DEFAULT_TEXT)
        setFileName(null)
        setFileHandle(undefined)
        setServerAbsolutePath(null)
        setServerPresetId(null)
        setTreeSelectedKey(null)
        setGenericFile(null)
        setCustomPath('')
        setSplashPathInput('')
        defaultSplashPathPrimedRef.current = false
        setSplash(true)
        setWorkspaceBootstrapPending(false)
        setBrowseMode('idle')
        setDirRouteKey(null)
      },
    })
  }, [])

  const onSaveClick = useCallback(async () => {
    if (!parsed.ok) {
      message.error('JSON 无效，无法保存。')
      return
    }
    const text = JSON.stringify(parsed.value, null, 2)
    try {
      if (serverAbsolutePath) {
        await saveFileToServer(serverAbsolutePath, text)
        setJsonText(text)
        setBaselineJsonText(text)
        message.success('已通过后端写入本机文件。')
        return
      }
      const mode = await saveJson(text, {
        handle: fileHandle,
        suggestedName: fileName ?? 'claude-config.json',
      })
      setJsonText(text)
      setBaselineJsonText(text)
      if (mode === 'written') {
        message.success('已保存到文件。')
      } else {
        message.success('已触发下载，请确认保存位置。')
      }
    } catch (e) {
      const err = e as { name?: string }
      if (err.name === 'AbortError') {
        return
      }
      message.error(e instanceof Error ? e.message : String(e))
    }
  }, [fileHandle, fileName, parsed, serverAbsolutePath])

  const saveDisabled = !parsed.ok || !configDirty

  /** 非左侧 generic 打开时，一律用 jsonText + 可视化编辑器（含从工具箱打开的任意 JSON） */
  const isSettingsFile = browseMode === 'file' && genericFile === null

  const canHeaderSave =
    (isSettingsFile && !saveDisabled) || (browseMode === 'file' && genericDirty)

  const onFormatClick = useCallback(() => {
    try {
      const pretty = formatJson(jsonText)
      setJsonText(pretty)
      setBaselineJsonText(pretty)
      message.success('已格式化。')
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    }
  }, [jsonText])

  const updateConfig = useCallback((next: Record<string, unknown>) => {
    setJsonText(JSON.stringify(next, null, 2))
  }, [])

  const onAddTopLevelKey = useCallback(() => {
    addKeyForm.resetFields()
    addKeyForm.setFieldsValue({ key: '', value: '{}' })
    setAddKeyOpen(true)
  }, [addKeyForm])

  const onAddKeyOk = useCallback(async () => {
    const vals = await addKeyForm.validateFields()
    if (!parsedObj) {
      return
    }
    const key = vals.key.trim()
    if (key.length === 0) {
      message.error('请填写键名。')
      return
    }
    if (key in parsedObj) {
      message.error('键已存在。')
      return
    }
    let v: unknown = {}
    try {
      v = vals.value.trim().length === 0 ? {} : (JSON.parse(vals.value) as unknown)
    } catch {
      message.error('值不是合法 JSON。')
      return
    }
    updateConfig({ ...parsedObj, [key]: v })
    setAddKeyOpen(false)
    message.success('已添加。')
  }, [addKeyForm, parsedObj, updateConfig])

  const workbench = (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {!apiOnline ? (
        <Alert
          type="warning"
          showIcon
          message="本机读取 API 未连接"
          description="请使用根目录命令 pnpm dev（会同时启动 Vite 与 Node 服务）。若只跑了 pnpm dev:client，浏览器无法通过代理访问 /api，本机路径加载不可用。"
        />
      ) : (
        <Alert
          type="success"
          showIcon
          message="本机读取 API 已就绪"
          description="首次使用需在启动页点「开始」；本浏览器会记住路径，下次直接进入。保存请用顶栏「保存」。"
        />
      )}
      <Card size="small" title="本机配置（Node 后端）">
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Space wrap>
            {presets.map((p) => (
              <Button
                key={p.id}
                disabled={!apiOnline}
                onClick={() => void loadFromPreset(p.id)}
              >
                {p.label}
                {!p.exists ? '（本机暂无）' : ''}
              </Button>
            ))}
          </Space>
          <Space.Compact style={{ width: '100%', maxWidth: 720 }}>
            <Input
              placeholder="或填写主目录下某 .json 的绝对路径"
              value={customPath}
              onChange={(e) => setCustomPath(e.target.value)}
              disabled={!apiOnline}
              style={{ fontFamily: 'monospace' }}
            />
            <Button type="primary" disabled={!apiOnline} onClick={() => void loadFromCustomPath()}>
              加载
            </Button>
          </Space.Compact>
          <Button type="link" onClick={onResetWorkspace} style={{ paddingInline: 0 }}>
            回到启动页（重新选择配置文件）
          </Button>
        </Space>
      </Card>
      <Card size="small" title="文件">
        <Space wrap>
          <Button type="primary" onClick={onOpenClick}>
            打开 JSON 文件
          </Button>
          <input
            ref={hiddenInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={onHiddenChange}
          />
          <Button onClick={() => void onSaveClick()} disabled={saveDisabled}>
            保存（与顶部相同）
          </Button>
          <Button onClick={onFormatClick}>格式化 JSON</Button>
        </Space>
        <Paragraph style={{ marginTop: 16, marginBottom: 0 }}>
          <Text type="secondary">当前文件：</Text>{' '}
          <Text>{fileName ?? '（未选择，演示数据在内存中）'}</Text>
        </Paragraph>
        {serverAbsolutePath ? (
          <Paragraph style={{ marginTop: 8, marginBottom: 0 }} copyable={{ text: serverAbsolutePath }}>
            <Text type="secondary">后端绑定路径：</Text> <Text code>{serverAbsolutePath}</Text>
            {serverPresetId ? (
              <>
                {' '}
                <Text type="secondary">（preset: {serverPresetId}）</Text>
              </>
            ) : null}
          </Paragraph>
        ) : null}
      </Card>
      <Card size="small" title="常见路径（纯浏览器方式需手动「打开」）">
        <Paragraph copyable={{ text: '~/.claude/settings.json' }}>
          <Text code>Claude Code</Text>：~/.claude/settings.json
        </Paragraph>
        <Paragraph style={{ marginBottom: 0 }}>
          <Text type="secondary">纯浏览器环境仍可用「打开 JSON」；有 API 时一般无需操作本页即可编辑。</Text>
        </Paragraph>
      </Card>
      {!parsed.ok ? (
        <Alert type="error" showIcon message="JSON 解析失败" description={parsed.message} />
      ) : null}
    </Space>
  )

  const configCenter = (
    <SettingsVisualEditor
      jsonText={jsonText}
      parsedOk={parsed.ok}
      parsedObj={parsedObj}
      updateConfig={updateConfig}
      onOpenAddKey={onAddTopLevelKey}
    />
  )

  const onSaveGenericFile = useCallback(async () => {
    if (!genericFile) {
      return
    }
    try {
      if (genericFile.mode === 'home-json') {
        await saveFileToServer(genericFile.absolutePath, genericFile.content)
      } else if (genericFile.mode === 'home-agent-fs') {
        await writeHomeAgentFsFile(genericFile.homeRelativePath, genericFile.content)
      } else {
        await writeClaudeFsFile(genericFile.relativePath, genericFile.content)
      }
      setGenericFile((gf) => (gf ? { ...gf, baseline: gf.content } : null))
      message.success('已保存')
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    }
  }, [genericFile])

  const onHeaderSave = useCallback(() => {
    if (isSettingsFile && !saveDisabled) {
      void onSaveClick()
      return
    }
    if (genericDirty) {
      void onSaveGenericFile()
    }
  }, [isSettingsFile, saveDisabled, genericDirty, onSaveClick, onSaveGenericFile])

  const onDeleteGenericFile = useCallback(async () => {
    if (!genericFile || genericFile.mode === 'home-json') {
      return
    }
    try {
      if (genericFile.mode === 'home-agent-fs') {
        await deleteHomeAgentFsPath(genericFile.homeRelativePath)
      } else {
        await deleteClaudeFsPath(genericFile.relativePath)
      }
      setGenericFile(null)
      setTreeSelectedKey(null)
      setTreeRefreshKey((k) => k + 1)
      setBrowseMode('idle')
      setDirRouteKey(null)
      message.success('已删除')
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e))
    }
  }, [genericFile])

  const onRevertGenericFile = useCallback(() => {
    setGenericFile((gf) => (gf ? { ...gf, content: gf.baseline } : null))
  }, [])

  const dirHandledKind = useMemo(
    () => (browseMode === 'dir' && dirRouteKey ? workspaceTreeHandledKind(dirRouteKey, false) : null),
    [browseMode, dirRouteKey],
  )

  const fileHandledKind = useMemo(
    () => (browseMode === 'file' && treeSelectedKey ? workspaceTreeHandledKind(treeSelectedKey, true) : null),
    [browseMode, treeSelectedKey],
  )

  useEffect(() => {
    if (browseMode !== 'file' || !treeSelectedKey) {
      autoTabTreeKeyRef.current = null
      return
    }
    if (autoTabTreeKeyRef.current === treeSelectedKey) {
      return
    }
    autoTabTreeKeyRef.current = treeSelectedKey
    setMainFileTab(workspaceTreeHandledKind(treeSelectedKey, true) ? 'guide' : 'source')
  }, [browseMode, treeSelectedKey])

  const headerPathText = useMemo(() => {
    if (browseMode === 'dir' && dirRouteKey) {
      if (dirRouteKey === WORKSPACE_TREE_CLAUDE_DIR_KEY && workspaceClaudeDir) {
        return shortTildePath(workspaceClaudeDir, workspaceHome)
      }
      const homeRoot = parseHomeAgentRootTreeKey(dirRouteKey)
      if (homeRoot) {
        return homeAgentDisplayPath(homeRoot)
      }
      if (isHomeAgentFsTreePath(dirRouteKey)) {
        return homeAgentDisplayPath(dirRouteKey)
      }
      if (!dirRouteKey.startsWith('__') && workspaceClaudeDir) {
        const abs = `${workspaceClaudeDir.replace(/\/$/, '')}/${dirRouteKey.replace(/^\/+/, '')}`
        return shortTildePath(abs, workspaceHome)
      }
      return dirRouteKey
    }
    if (browseMode === 'file') {
      if (genericFile?.absolutePath) {
        return shortTildePath(genericFile.absolutePath, workspaceHome)
      }
      if (serverAbsolutePath) {
        return shortTildePath(serverAbsolutePath, workspaceHome)
      }
      if (treeSelectedKey === WORKSPACE_TREE_HOME_JSON_KEY && workspaceHome) {
        return '~/.claude.json'
      }
      if (treeSelectedKey === 'settings.json' && workspaceClaudeDir) {
        const abs = `${workspaceClaudeDir.replace(/\/$/, '')}/settings.json`
        return shortTildePath(abs, workspaceHome)
      }
      if (treeSelectedKey && isHomeAgentFsTreePath(treeSelectedKey)) {
        return homeAgentDisplayPath(treeSelectedKey)
      }
      if (treeSelectedKey && workspaceClaudeDir && !treeSelectedKey.startsWith('__')) {
        const abs = `${workspaceClaudeDir.replace(/\/$/, '')}/${treeSelectedKey.replace(/^\/+/, '')}`
        return shortTildePath(abs, workspaceHome)
      }
      if (fileName) {
        return fileName
      }
    }
    return '—'
  }, [
    browseMode,
    dirRouteKey,
    workspaceClaudeDir,
    workspaceHome,
    genericFile,
    serverAbsolutePath,
    treeSelectedKey,
    fileName,
  ])

  const headerMenuItems: MenuProps['items'] = useMemo(
    () => [
      { key: 'wb', label: '工具箱', onClick: () => setWorkbenchOpen(true) },
      { type: 'divider' },
      { key: 'reset', label: '回启动页…', danger: true, onClick: () => onResetWorkspace() },
    ],
    [onResetWorkspace],
  )

  /** 与 JsonOutlinePanel 一致：合法 JSON 且根为对象（非数组）才可结构化展示 */
  const genericStructuredOk = useMemo(() => {
    if (!genericFile) {
      return false
    }
    const p = tryParseJson(genericFile.content)
    if (!p.ok) {
      return false
    }
    const root = p.value
    return root !== null && typeof root === 'object' && !Array.isArray(root)
  }, [genericFile])

  const showStructuredTab = useMemo(() => {
    if (browseMode !== 'file') {
      return false
    }
    if (isSettingsFile) {
      return parsed.ok
    }
    return genericStructuredOk
  }, [browseMode, isSettingsFile, parsed.ok, genericStructuredOk])

  useEffect(() => {
    if (browseMode === 'file' && !showStructuredTab && mainFileTab === 'structured') {
      setMainFileTab(fileHandledKind ? 'guide' : 'source')
    }
  }, [browseMode, showStructuredTab, mainFileTab, fileHandledKind])

  const guideDisplayPath = useMemo(() => {
    if (browseMode === 'dir' && dirRouteKey) {
      if (dirRouteKey === WORKSPACE_TREE_CLAUDE_DIR_KEY) {
        return workspaceClaudeDir ? shortTildePath(workspaceClaudeDir, workspaceHome) : '~/.claude'
      }
      const homeRoot = parseHomeAgentRootTreeKey(dirRouteKey)
      if (homeRoot) {
        return homeAgentDisplayPath(homeRoot)
      }
      if (isHomeAgentFsTreePath(dirRouteKey)) {
        return homeAgentDisplayPath(dirRouteKey)
      }
      if (workspaceClaudeDir) {
        const abs = `${workspaceClaudeDir.replace(/\/$/, '')}/${dirRouteKey.replace(/^\/+/, '')}`
        return shortTildePath(abs, workspaceHome)
      }
    }
    if (browseMode === 'file') {
      return headerPathText
    }
    return null
  }, [browseMode, dirRouteKey, workspaceClaudeDir, workspaceHome, headerPathText])

  const guideAbsolutePath = useMemo(() => {
    if (browseMode === 'dir' && dirRouteKey) {
      if (dirRouteKey === WORKSPACE_TREE_CLAUDE_DIR_KEY) {
        return workspaceClaudeDir
      }
      const homeRoot = parseHomeAgentRootTreeKey(dirRouteKey)
      if (homeRoot && workspaceHome) {
        return `${workspaceHome}/${homeRoot}`
      }
      if (isHomeAgentFsTreePath(dirRouteKey) && workspaceHome) {
        return `${workspaceHome}/${dirRouteKey.replace(/^\/+/, '')}`
      }
      if (workspaceClaudeDir && !dirRouteKey.startsWith('__')) {
        return `${workspaceClaudeDir.replace(/\/$/, '')}/${dirRouteKey.replace(/^\/+/, '')}`
      }
    }
    if (browseMode === 'file') {
      return genericFile?.absolutePath ?? serverAbsolutePath ?? null
    }
    return null
  }, [browseMode, dirRouteKey, workspaceClaudeDir, workspaceHome, genericFile, serverAbsolutePath])

  const fileSampleMeta = useMemo(() => {
    if (browseMode !== 'file') {
      return null
    }
    if (genericFile?.mode === 'home-json') {
      return { variant: 'home-claude-json' as const, fileLabel: '~/.claude.json' }
    }
    if (genericFile) {
      const label =
        genericFile.mode === 'home-agent-fs'
          ? genericFile.homeRelativePath
          : genericFile.relativePath
      switch (label) {
        case 'CLAUDE.md':
          return { variant: 'claude-memory' as const, fileLabel: label }
        case 'hooks.json':
        case 'hooks.yaml':
        case 'hooks.yml':
          return { variant: 'claude-hooks' as const, fileLabel: label }
        case 'mcp.json':
        case 'mcp_servers.json':
          return { variant: 'claude-mcp' as const, fileLabel: label }
        case 'config.json':
          return { variant: 'claude-config' as const, fileLabel: label }
        case '.cursor/mcp.json':
          return { variant: 'cursor-mcp' as const, fileLabel: label }
        case '.cursor/cli-config.json':
          return { variant: 'cursor-cli-config' as const, fileLabel: label }
        case '.codex/config.toml':
          return { variant: 'codex-config' as const, fileLabel: label }
        case '.gemini/settings.json':
          return { variant: 'gemini-settings' as const, fileLabel: label }
        case '.config/opencode/opencode.json':
          return { variant: 'opencode-config' as const, fileLabel: label }
        case '.config/opencode/tui.json':
          return { variant: 'opencode-tui' as const, fileLabel: label }
        default:
          break
      }
      const baseName = label.split(/[/\\]/).pop() ?? label
      const jsonish =
        /\.(json|jsonc)$/i.test(baseName) ||
        (() => {
          const p = tryParseJson(genericFile.content)
          return p.ok
        })()
      return jsonish
        ? { variant: 'generic-json' as const, fileLabel: label }
        : { variant: 'generic-text' as const, fileLabel: label }
    }
    if (isSettingsFile) {
      if (treeSelectedKey === 'settings.json') {
        return { variant: 'settings' as const, fileLabel: 'settings.json' }
      }
      return { variant: 'generic-json' as const, fileLabel: fileName ?? '当前文件' }
    }
    return { variant: 'generic-json' as const, fileLabel: fileName ?? '当前文件' }
  }, [browseMode, genericFile, isSettingsFile, treeSelectedKey, fileName])

  if (splash) {
    const presetSettings = presets.find((p) => p.id === 'claude-code-settings')
    return (
      <Layout style={{ minHeight: '100vh', background: '#fafafa' }}>
        <Content
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 24,
          }}
        >
          <Card title="选择 Claude 配置文件" style={{ width: '100%', maxWidth: 520 }}>
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              {!apiOnline ? (
                <Alert
                  type="warning"
                  showIcon
                  message="本机 API 未连接"
                  description="请在本仓库根目录运行 pnpm dev，待连接成功后再点「开始」。"
                />
              ) : null}
              <Paragraph style={{ marginBottom: 0 }}>
                只在这一步确认要编辑的 JSON 路径。联网后会自动把本机{' '}
                <Text code>Claude Code</Text> 的 settings 绝对路径填进下面输入框；可直接点「开始」，也可改成其它
                <Text code>.json</Text> 绝对路径。
              </Paragraph>
              {presetSettings ? (
                <Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 12 }}>
                  当前默认：
                  <Text code copyable={{ text: presetSettings.path }}>
                    {presetSettings.path}
                  </Text>
                </Paragraph>
              ) : null}
              <Input.TextArea
                value={splashPathInput}
                onChange={(e) => setSplashPathInput(e.target.value)}
                placeholder="留空并点「开始」：按 Claude Code 预设加载；或粘贴主目录下某 .json 的绝对路径"
                rows={3}
                disabled={!apiOnline}
                style={{ fontFamily: 'monospace', fontSize: 13 }}
              />
              <Button
                type="primary"
                block
                size="large"
                disabled={!apiOnline}
                onClick={() => void onSplashStart()}
              >
                开始
              </Button>
            </Space>
          </Card>
        </Content>
      </Layout>
    )
  }

  if (!splash && workspaceBootstrapPending) {
    if (!apiOnline) {
      return (
        <Layout style={{ minHeight: '100vh', background: '#fafafa' }}>
          <Content style={{ padding: 48, maxWidth: 520, margin: '0 auto' }}>
            <Alert
              type="warning"
              showIcon
              message="正在等待本机 API"
              description="已记住你上次的配置文件路径。请运行 pnpm dev，连上后将自动打开。"
            />
            <div style={{ marginTop: 32, textAlign: 'center' }}>
              <Spin />
            </div>
            <div style={{ marginTop: 24, textAlign: 'center' }}>
              <Button
                type="link"
                onClick={() => {
                  clearStoredWorkspace()
                  defaultSplashPathPrimedRef.current = false
                  setSplashPathInput('')
                  setSplash(true)
                  setWorkspaceBootstrapPending(false)
                }}
              >
                改用手动选择路径
              </Button>
            </div>
          </Content>
        </Layout>
      )
    }
    return (
      <Layout style={{ minHeight: '100vh' }}>
        <Content
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 48,
            gap: 16,
          }}
        >
          <Spin size="large" tip="正在加载上次保存的工作区…" />
        </Content>
      </Layout>
    )
  }

  return (
    <Layout
      className="app-root-layout"
      style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
    >
      <Header
        style={{
          background: '#fff',
          height: 36,
          lineHeight: '34px',
          paddingInline: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexShrink: 0,
          borderBottom: '1px solid #f0f0f0',
        }}
      >
        <Button type="text" size="small" style={{ paddingInline: 6 }} onClick={() => setFileTreeCollapsed((c) => !c)}>
          {fileTreeCollapsed ? '展开侧栏' : '收起侧栏'}
        </Button>
        <Text ellipsis style={{ flex: 1, minWidth: 0, fontSize: 12, fontFamily: 'monospace' }} title={headerPathText}>
          {headerPathText}
        </Text>
        {!parsed.ok && browseMode === 'file' && isSettingsFile ? <Tag color="error">JSON 无效</Tag> : null}
        {(configDirty || genericDirty) && browseMode === 'file' ? <Tag color="warning">未保存</Tag> : null}
        <Button type="primary" size="small" disabled={!canHeaderSave} onClick={() => void onHeaderSave()}>
          保存
        </Button>
        <Dropdown menu={{ items: headerMenuItems }} trigger={['click']}>
          <Button size="small" type="text" style={{ paddingInline: 6 }}>
            ···
          </Button>
        </Dropdown>
      </Header>
      <Layout
        className="app-main-row"
        style={{ flex: '1 1 0%', minHeight: 0, flexDirection: 'row', overflow: 'hidden' }}
      >
        <Sider
          className="app-file-sider"
          width={fileTreeWidth}
          collapsed={fileTreeCollapsed}
          collapsedWidth={0}
          trigger={null}
          theme="light"
          style={{
            overflow: 'hidden',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            borderRight: fileTreeCollapsed ? 'none' : '1px solid #f0f0f0',
          }}
        >
          <div
            className="app-sider-scroll"
            style={{
              width: fileTreeWidth,
              pointerEvents: fileTreeCollapsed ? 'none' : undefined,
              visibility: fileTreeCollapsed ? 'hidden' : undefined,
            }}
          >
            <ClaudeFileTreeSider
              apiOnline={apiOnline}
              refreshKey={treeRefreshKey}
              selectedKey={treeSelectedKey}
              onTreeSelect={handleTreeSelect}
              onWorkspaceMeta={onWorkspaceMeta}
              onFsMutate={() => setTreeRefreshKey((k) => k + 1)}
              onTreeNodeDeleted={onWorkspaceTreeNodeDeleted}
            />
          </div>
        </Sider>
        {!fileTreeCollapsed ? (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="拖动调整左侧文件树宽度"
            onMouseDown={onFileTreeResizePointerDown}
            style={{
              width: 10,
              flex: '0 0 10px',
              cursor: 'col-resize',
              display: 'flex',
              alignItems: 'stretch',
              justifyContent: 'center',
              userSelect: 'none',
              touchAction: 'none',
              marginLeft: -5,
              zIndex: 4,
            }}
          >
            <div
              style={{
                width: 3,
                alignSelf: 'stretch',
                minHeight: 160,
                marginBlock: 8,
                background: '#e0e0e0',
                borderRadius: 2,
              }}
            />
          </div>
        ) : null}
        <Content
          style={{
            padding: 16,
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: browseMode === 'file' ? 'hidden' : 'auto',
          }}
        >
          {browseMode === 'idle' ? (
            <Alert type="info" showIcon message="在左侧选择文件或目录" />
          ) : null}
          {browseMode === 'dir' && dirRouteKey ? (
            <div style={{ flex: 1, minHeight: 0, overflow: 'auto', width: '100%' }}>
              {dirHandledKind === 'skills-dir' ? (
                <SpecialDirGuidePanel
                  kind="skills"
                  apiOnline={apiOnline}
                  refreshToken={treeRefreshKey}
                  onFsChange={() => setTreeRefreshKey((k) => k + 1)}
                />
              ) : null}
              {dirHandledKind === 'agents-dir' ? (
                <SpecialDirGuidePanel
                  kind="agents"
                  apiOnline={apiOnline}
                  refreshToken={treeRefreshKey}
                  onFsChange={() => setTreeRefreshKey((k) => k + 1)}
                />
              ) : null}
              {dirHandledKind === 'plugins-dir' ? (
                <SpecialDirGuidePanel
                  kind="plugins"
                  apiOnline={apiOnline}
                  refreshToken={treeRefreshKey}
                  onFsChange={() => setTreeRefreshKey((k) => k + 1)}
                />
              ) : null}
              {dirHandledKind &&
              dirHandledKind !== 'skills-dir' &&
              dirHandledKind !== 'agents-dir' &&
              dirHandledKind !== 'plugins-dir' ? (
                <HandledPathGuidePanel
                  kind={dirHandledKind}
                  displayPath={guideDisplayPath}
                  absolutePath={guideAbsolutePath}
                />
              ) : null}
              {!dirHandledKind ? (
                <DirBrowsePanel dirKey={dirRouteKey} home={workspaceHome} claudeDir={workspaceClaudeDir} />
              ) : null}
            </div>
          ) : null}
          {browseMode === 'file' ? (
            <Tabs
              className="app-workspace-tabs"
              style={{ flex: 1, minHeight: 0, width: '100%' }}
              activeKey={mainFileTab}
              onChange={(k) => setMainFileTab(k as 'guide' | 'source' | 'structured' | 'sample')}
              items={[
                ...(fileHandledKind
                  ? [
                      {
                        key: 'guide',
                        label: 'Guide',
                        children: (
                          <div className="app-tab-pane-body" style={{ overflow: 'auto' }}>
                            <HandledPathGuidePanel
                              kind={fileHandledKind}
                              displayPath={guideDisplayPath}
                              absolutePath={guideAbsolutePath}
                            />
                          </div>
                        ),
                      },
                    ]
                  : []),
                {
                  key: 'source',
                  label: '文件',
                  children: isSettingsFile ? (
                    <div className="app-tab-pane-body">
                      <Space wrap style={{ flexShrink: 0 }}>
                        <Button type="primary" disabled={saveDisabled} onClick={() => void onSaveClick()}>
                          保存
                        </Button>
                        <Button onClick={onFormatClick}>格式化</Button>
                      </Space>
                      <div style={{ flex: 1, minHeight: 0 }}>
                        <SourceCodeEditor
                          fileNameOrPath="settings.json"
                          language="json"
                          value={jsonText}
                          onChange={setJsonText}
                          height="100%"
                        />
                      </div>
                    </div>
                  ) : genericFile ? (
                    <ClaudeGenericFilePanel
                      relativePath={
                        genericFile.mode === 'home-json'
                          ? '~/.claude.json'
                          : genericFile.mode === 'home-agent-fs'
                            ? genericFile.homeRelativePath
                            : genericFile.relativePath
                      }
                      absolutePath={genericFile.absolutePath}
                      homeDir={workspaceHome}
                      content={genericFile.content}
                      dirty={genericDirty}
                      onChangeContent={(next) =>
                        setGenericFile((gf) => (gf ? { ...gf, content: next } : null))
                      }
                      onSave={onSaveGenericFile}
                      onDelete={onDeleteGenericFile}
                      onRevert={onRevertGenericFile}
                      allowDelete={genericFile.mode === 'claude-fs' || genericFile.mode === 'home-agent-fs'}
                    />
                  ) : (
                    <div className="app-tab-pane-body" style={{ overflow: 'auto' }}>
                      <Alert type="warning" showIcon message="未加载文件内容" />
                    </div>
                  ),
                },
                ...(showStructuredTab
                  ? [
                      {
                        key: 'structured',
                        label: '结构化',
                        children: (
                          <div className="app-tab-pane-body" style={{ overflow: 'auto' }}>
                            {isSettingsFile ? configCenter : <JsonOutlinePanel jsonText={genericFile!.content} />}
                          </div>
                        ),
                      },
                    ]
                  : []),
                {
                  key: 'sample',
                  label: 'Sample',
                  children: fileSampleMeta ? (
                    <FileSamplePanel variant={fileSampleMeta.variant} fileLabel={fileSampleMeta.fileLabel} />
                  ) : (
                    <div className="app-tab-pane-body" style={{ overflow: 'auto' }}>
                      <Alert type="info" showIcon message="当前无示例上下文" />
                    </div>
                  ),
                },
              ]}
            />
          ) : null}
        </Content>
      </Layout>
      <Modal
        title="工具箱"
        open={workbenchOpen}
        onCancel={() => setWorkbenchOpen(false)}
        footer={null}
        width={760}
        destroyOnClose
      >
        {workbench}
      </Modal>
      <Modal
        title="新增顶层键"
        open={addKeyOpen}
        onOk={onAddKeyOk}
        onCancel={() => setAddKeyOpen(false)}
        destroyOnClose
      >
        <Form form={addKeyForm} layout="vertical">
          <Form.Item name="key" label="键名" rules={[{ required: true, message: '必填' }]}>
            <Input placeholder="例如 permissions" />
          </Form.Item>
          <Form.Item name="value" label="JSON 值" rules={[{ required: true }]}>
            <Input.TextArea rows={8} placeholder="{}" style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Form>
      </Modal>
    </Layout>
  )
}
