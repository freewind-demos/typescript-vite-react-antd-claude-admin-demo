import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { URL } from 'node:url'
import {
  buildClaudeTree,
  deleteClaudePath,
  joinUnderClaude,
  listClaudeDirChildren,
  mkdirClaudeRelative,
  readClaudeFile,
  writeClaudeFile,
} from './claudeFs.js'
import { runClaudeCodeAllowlisted } from './claudeCodeRunner.js'
import { deleteHomeAgentPath, readHomeAgentFile, writeHomeAgentFile } from './homeAgentFs.js'
import { buildWorkspaceLeftTree } from './workspaceLeftTree.js'
import { buildFileTreeUnder } from './dirTree.js'
import { extractMdSummary } from './yamlLite.js'

const homedir = os.homedir()

const CLAUDE_DIR = path.join(homedir, '.claude')
const SKILLS_DIR = path.join(CLAUDE_DIR, 'skills')
const AGENTS_DIR = path.join(CLAUDE_DIR, 'agents')

const PRESETS = {
  'claude-code-settings': {
    label: 'Claude Code（~/.claude/settings.json）',
    absolute: path.join(homedir, '.claude/settings.json'),
  },
  'global-claude-json': {
    label: '主目录 ~/.claude.json',
    absolute: path.join(homedir, '.claude.json'),
  },
} as const

type PresetId = keyof typeof PRESETS

function isPresetId(id: string): id is PresetId {
  return Object.hasOwn(PRESETS, id)
}

function makeCodedError(message: string, code: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string }
  err.code = code
  return err
}

function errorCode(e: unknown): string | undefined {
  if (e && typeof e === 'object' && 'code' in e) {
    const c = (e as { code: unknown }).code
    return typeof c === 'string' ? c : undefined
  }
  return undefined
}

function resolveUnderHome(candidatePath: string): string {
  const resolved = path.resolve(candidatePath)
  const home = path.resolve(homedir)
  const prefix = home.endsWith(path.sep) ? home : home + path.sep
  if (resolved !== home && !resolved.startsWith(prefix)) {
    throw makeCodedError('仅允许访问用户主目录下的路径', 'EPOLICY')
  }
  if (!resolved.toLowerCase().endsWith('.json')) {
    throw makeCodedError('仅允许 .json 文件', 'EPOLICY')
  }
  return resolved
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
  })
  res.end(JSON.stringify(body))
}

type ReadResult = { path: string; exists: boolean; content: string }

async function readFileSafe(absPath: string): Promise<ReadResult> {
  const p = resolveUnderHome(absPath)
  try {
    const content = await fs.readFile(p, 'utf8')
    return { path: p, exists: true, content }
  } catch (e: unknown) {
    if (errorCode(e) === 'ENOENT') {
      return { path: p, exists: false, content: '{\n  \n}' }
    }
    throw e
  }
}

async function writeFileSafe(absPath: string, text: string): Promise<string> {
  let parsed: unknown
  try {
    parsed = JSON.parse(text) as unknown
  } catch (e: unknown) {
    throw makeCodedError(
      `JSON 无效：${e instanceof Error ? e.message : String(e)}`,
      'EJSON',
    )
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw makeCodedError('根节点必须是 JSON 对象 {}', 'EJSON')
  }
  const p = resolveUnderHome(absPath)
  const dir = path.dirname(p)
  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(p, `${JSON.stringify(parsed, null, 2)}\n`, 'utf8')
  return p
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

type PresetListItem = { id: string; label: string; path: string; exists: boolean }

async function listPresets(): Promise<PresetListItem[]> {
  const out: PresetListItem[] = []
  for (const [id, { label, absolute }] of Object.entries(PRESETS)) {
    try {
      await fs.access(absolute)
      out.push({ id, label, path: absolute, exists: true })
    } catch {
      out.push({ id, label, path: absolute, exists: false })
    }
  }
  return out
}

function joinResolvedUnderRoot(rel: string, rootDir: string): string {
  const trimmed = rel.trim().replace(/\\/g, '/')
  if (trimmed.includes('..') || path.isAbsolute(trimmed)) {
    throw makeCodedError('非法相对路径', 'EPOLICY')
  }
  const full = path.resolve(path.join(rootDir, trimmed))
  const base = path.resolve(rootDir)
  const prefix = base.endsWith(path.sep) ? base : base + path.sep
  if (full !== base && !full.startsWith(prefix)) {
    throw makeCodedError('路径越界', 'EPOLICY')
  }
  return full
}

async function readMarkdownUnderRoot(
  rel: string,
  rootDir: string,
  defaultContent: string,
): Promise<{ absolutePath: string; exists: boolean; content: string }> {
  const full = joinResolvedUnderRoot(rel, rootDir)
  if (!full.toLowerCase().endsWith('.md')) {
    throw makeCodedError('仅允许 .md 文件', 'EPOLICY')
  }
  try {
    const content = await fs.readFile(full, 'utf8')
    return { absolutePath: full, exists: true, content }
  } catch (e: unknown) {
    if (errorCode(e) === 'ENOENT') {
      return { absolutePath: full, exists: false, content: defaultContent }
    }
    throw e
  }
}

async function writeMarkdownUnderRoot(rel: string, rootDir: string, text: string): Promise<string> {
  const full = joinResolvedUnderRoot(rel, rootDir)
  if (!full.toLowerCase().endsWith('.md')) {
    throw makeCodedError('仅允许 .md 文件', 'EPOLICY')
  }
  await fs.mkdir(path.dirname(full), { recursive: true })
  await fs.writeFile(full, text, 'utf8')
  return full
}

type SkillListItem = {
  name: string
  relativePath: string
  exists: boolean
  displayName?: string
  descriptionPreview?: string
}

async function listSkillFolders(): Promise<SkillListItem[]> {
  await fs.mkdir(SKILLS_DIR, { recursive: true })
  let entries: import('node:fs').Dirent[]
  try {
    entries = await fs.readdir(SKILLS_DIR, { withFileTypes: true })
  } catch {
    return []
  }
  const out: SkillListItem[] = []
  for (const ent of entries) {
    if (!ent.isDirectory()) {
      continue
    }
    const rel = `${ent.name}/SKILL.md`
    const full = path.join(SKILLS_DIR, ent.name, 'SKILL.md')
    let exists = false
    try {
      await fs.access(full)
      exists = true
    } catch {
      exists = false
    }
    out.push({ name: ent.name, relativePath: rel, exists })
  }
  out.sort((a, b) => a.name.localeCompare(b.name))
  await Promise.all(
    out.map(async (item) => {
      if (!item.exists) {
        return
      }
      try {
        const raw = await fs.readFile(path.join(SKILLS_DIR, item.name, 'SKILL.md'), 'utf8')
        const sum = extractMdSummary(raw, item.name)
        item.displayName = sum.displayName
        item.descriptionPreview = sum.descriptionPreview
      } catch {
        /* ignore */
      }
    }),
  )
  return out
}

type AgentListItem = {
  name: string
  relativePath: string
  exists: boolean
  displayName?: string
  descriptionPreview?: string
}

async function listAgentFiles(): Promise<AgentListItem[]> {
  await fs.mkdir(AGENTS_DIR, { recursive: true })
  let entries: import('node:fs').Dirent[]
  try {
    entries = await fs.readdir(AGENTS_DIR, { withFileTypes: true })
  } catch {
    return []
  }
  const out: AgentListItem[] = []
  for (const ent of entries) {
    if (!ent.isFile() || !ent.name.toLowerCase().endsWith('.md')) {
      continue
    }
    const base = ent.name.replace(/\.md$/i, '')
    out.push({ name: base, relativePath: ent.name, exists: true })
  }
  out.sort((a, b) => a.name.localeCompare(b.name))
  await Promise.all(
    out.map(async (item) => {
      try {
        const full = path.join(AGENTS_DIR, item.relativePath)
        const raw = await fs.readFile(full, 'utf8')
        const sum = extractMdSummary(raw, item.name)
        item.displayName = sum.displayName
        item.descriptionPreview = sum.descriptionPreview
      } catch {
        /* ignore */
      }
    }),
  )
  return out
}

async function readSettingsPluginsField(): Promise<unknown> {
  const p = path.join(CLAUDE_DIR, 'settings.json')
  try {
    const t = await fs.readFile(p, 'utf8')
    const o = JSON.parse(t) as Record<string, unknown>
    return o.plugins ?? null
  } catch {
    return null
  }
}

function validateClaudeCreateName(name: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(name)
}

function validateClaudeParentRelative(parent: string): boolean {
  const trimmed = parent.trim().replace(/\\/g, '/').replace(/^\/+/, '')
  if (trimmed === '') {
    return true
  }
  if (trimmed.includes('..') || path.isAbsolute(trimmed)) {
    return false
  }
  return /^[a-zA-Z0-9/_.-]+$/.test(trimmed)
}

function normalizeClaudeParent(parent: string): string {
  return parent.trim().replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
}

function defaultNewFileContent(relativePath: string): string {
  const lower = relativePath.toLowerCase()
  if (lower.endsWith('skill.md')) {
    return `---
name: new-skill
description: 在此用一句话描述技能用途。
---

## 说明

在这里写技能正文与约束。

`
  }
  if (lower.endsWith('.md')) {
    return `---
name: note
description: 
---

`
  }
  return ''
}

export function createConfigApiServer(): http.Server {
  return http.createServer(async (req, res) => {
    if (!req.url || !req.method) {
      res.writeHead(400)
      res.end()
      return
    }

    const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`)
    /** 去掉尾部 `/`，避免 `/api/claude-fs/tree/` 等无法匹配路由 */
    const pathname = url.pathname.replace(/\/+$/, '') || '/'

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      })
      res.end()
      return
    }

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, { ok: true })
        return
      }

      if (req.method === 'GET' && pathname === '/api/presets') {
        const presets = await listPresets()
        sendJson(res, 200, { presets })
        return
      }

      if (req.method === 'GET' && pathname === '/api/preset') {
        const id = url.searchParams.get('id')
        if (!id || !isPresetId(id)) {
          sendJson(res, 400, { error: '未知 preset id' })
          return
        }
        const { absolute } = PRESETS[id]
        const r = await readFileSafe(absolute)
        sendJson(res, 200, { presetId: id, ...r })
        return
      }

      if (req.method === 'GET' && pathname === '/api/file') {
        const raw = url.searchParams.get('path')
        if (!raw) {
          sendJson(res, 400, { error: '缺少 path 参数' })
          return
        }
        const r = await readFileSafe(raw)
        sendJson(res, 200, r)
        return
      }

      if (req.method === 'PUT' && pathname === '/api/file') {
        const raw = await readBody(req)
        let body: unknown
        try {
          body = JSON.parse(raw) as unknown
        } catch {
          sendJson(res, 400, { error: '请求体必须是 JSON' })
          return
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          sendJson(res, 400, { error: '需要 { path, content }' })
          return
        }
        const rec = body as Record<string, unknown>
        const p = rec.path
        const content = rec.content
        if (typeof p !== 'string' || typeof content !== 'string') {
          sendJson(res, 400, { error: '需要 { path, content }' })
          return
        }
        const written = await writeFileSafe(p, content)
        sendJson(res, 200, { ok: true, path: written })
        return
      }

      if (req.method === 'GET' && pathname === '/api/skills') {
        const skills = await listSkillFolders()
        sendJson(res, 200, { skills, root: SKILLS_DIR })
        return
      }

      if (req.method === 'GET' && pathname === '/api/skills/file-tree') {
        const tree = await buildFileTreeUnder(SKILLS_DIR)
        sendJson(res, 200, { tree, root: SKILLS_DIR })
        return
      }

      if (req.method === 'GET' && pathname === '/api/skills/content') {
        const rel = url.searchParams.get('relativePath')
        if (!rel) {
          sendJson(res, 400, { error: '缺少 relativePath' })
          return
        }
        const r = await readMarkdownUnderRoot(rel, SKILLS_DIR, '---\nname: skill\ndescription: \n---\n\n')
        sendJson(res, 200, { relativePath: rel, ...r })
        return
      }

      if (req.method === 'PUT' && pathname === '/api/skills/content') {
        const raw = await readBody(req)
        let body: unknown
        try {
          body = JSON.parse(raw) as unknown
        } catch {
          sendJson(res, 400, { error: '请求体必须是 JSON' })
          return
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          sendJson(res, 400, { error: '需要 { relativePath, content }' })
          return
        }
        const rec = body as Record<string, unknown>
        const rel = rec.relativePath
        const content = rec.content
        if (typeof rel !== 'string' || typeof content !== 'string') {
          sendJson(res, 400, { error: '需要 { relativePath, content }' })
          return
        }
        const written = await writeMarkdownUnderRoot(rel, SKILLS_DIR, content)
        sendJson(res, 200, { ok: true, path: written })
        return
      }

      if (req.method === 'GET' && pathname === '/api/agents') {
        const agents = await listAgentFiles()
        sendJson(res, 200, { agents, root: AGENTS_DIR })
        return
      }

      if (req.method === 'GET' && pathname === '/api/agents/file-tree') {
        const tree = await buildFileTreeUnder(AGENTS_DIR)
        sendJson(res, 200, { tree, root: AGENTS_DIR })
        return
      }

      if (req.method === 'GET' && pathname === '/api/agents/content') {
        const rel = url.searchParams.get('relativePath')
        if (!rel) {
          sendJson(res, 400, { error: '缺少 relativePath' })
          return
        }
        const r = await readMarkdownUnderRoot(rel, AGENTS_DIR, '---\nname: agent\ndescription: \n---\n\n')
        sendJson(res, 200, { relativePath: rel, ...r })
        return
      }

      if (req.method === 'PUT' && pathname === '/api/agents/content') {
        const raw = await readBody(req)
        let body: unknown
        try {
          body = JSON.parse(raw) as unknown
        } catch {
          sendJson(res, 400, { error: '请求体必须是 JSON' })
          return
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          sendJson(res, 400, { error: '需要 { relativePath, content }' })
          return
        }
        const rec = body as Record<string, unknown>
        const rel = rec.relativePath
        const content = rec.content
        if (typeof rel !== 'string' || typeof content !== 'string') {
          sendJson(res, 400, { error: '需要 { relativePath, content }' })
          return
        }
        const written = await writeMarkdownUnderRoot(rel, AGENTS_DIR, content)
        sendJson(res, 200, { ok: true, path: written })
        return
      }

      if (req.method === 'GET' && pathname === '/api/claude-fs/tree') {
        const tree = await buildClaudeTree(CLAUDE_DIR)
        sendJson(res, 200, { tree, root: CLAUDE_DIR })
        return
      }

      if (req.method === 'GET' && pathname === '/api/workspace-left-tree') {
        const tree = await buildWorkspaceLeftTree(CLAUDE_DIR)
        const homeJsonPath = path.join(homedir, '.claude.json')
        sendJson(res, 200, {
          tree,
          home: homedir,
          homeJsonPath,
          claudeDir: CLAUDE_DIR,
        })
        return
      }

      if (req.method === 'GET' && pathname === '/api/home-agent-fs/read') {
        const rel = url.searchParams.get('relativePath')
        if (!rel) {
          sendJson(res, 400, { error: '缺少 relativePath' })
          return
        }
        const r = await readHomeAgentFile(rel, homedir)
        sendJson(res, 200, { relativePath: rel, ...r })
        return
      }

      if (req.method === 'PUT' && pathname === '/api/home-agent-fs/write') {
        const raw = await readBody(req)
        let body: unknown
        try {
          body = JSON.parse(raw) as unknown
        } catch {
          sendJson(res, 400, { error: '请求体必须是 JSON' })
          return
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          sendJson(res, 400, { error: '需要 { relativePath, content }' })
          return
        }
        const rec = body as Record<string, unknown>
        const rel = rec.relativePath
        const content = rec.content
        if (typeof rel !== 'string' || typeof content !== 'string') {
          sendJson(res, 400, { error: '需要 { relativePath, content }' })
          return
        }
        const written = await writeHomeAgentFile(rel, homedir, content)
        sendJson(res, 200, { ok: true, path: written })
        return
      }

      if (req.method === 'DELETE' && pathname === '/api/home-agent-fs/delete') {
        const rel = url.searchParams.get('relativePath')
        if (!rel) {
          sendJson(res, 400, { error: '缺少 relativePath' })
          return
        }
        const recursive = url.searchParams.get('recursive') === '1'
        await deleteHomeAgentPath(rel, homedir, { recursive })
        sendJson(res, 200, { ok: true })
        return
      }

      if (req.method === 'GET' && pathname === '/api/claude-fs/read') {
        const rel = url.searchParams.get('relativePath')
        if (!rel) {
          sendJson(res, 400, { error: '缺少 relativePath' })
          return
        }
        const r = await readClaudeFile(rel, CLAUDE_DIR)
        sendJson(res, 200, { relativePath: rel, ...r })
        return
      }

      if (req.method === 'PUT' && pathname === '/api/claude-fs/write') {
        const raw = await readBody(req)
        let body: unknown
        try {
          body = JSON.parse(raw) as unknown
        } catch {
          sendJson(res, 400, { error: '请求体必须是 JSON' })
          return
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          sendJson(res, 400, { error: '需要 { relativePath, content }' })
          return
        }
        const rec = body as Record<string, unknown>
        const rel = rec.relativePath
        const content = rec.content
        if (typeof rel !== 'string' || typeof content !== 'string') {
          sendJson(res, 400, { error: '需要 { relativePath, content }' })
          return
        }
        const written = await writeClaudeFile(rel, CLAUDE_DIR, content)
        sendJson(res, 200, { ok: true, path: written })
        return
      }

      if (req.method === 'DELETE' && pathname === '/api/claude-fs/delete') {
        const rel = url.searchParams.get('relativePath')
        if (!rel) {
          sendJson(res, 400, { error: '缺少 relativePath' })
          return
        }
        const recursive = url.searchParams.get('recursive') === '1'
        await deleteClaudePath(rel, CLAUDE_DIR, { recursive })
        sendJson(res, 200, { ok: true })
        return
      }

      if (req.method === 'GET' && pathname === '/api/claude-fs/children') {
        const parent = url.searchParams.get('parent') ?? ''
        if (!validateClaudeParentRelative(parent)) {
          sendJson(res, 400, { error: '非法 parent 路径' })
          return
        }
        const parentNorm = normalizeClaudeParent(parent)
        const entries = await listClaudeDirChildren(parentNorm, CLAUDE_DIR)
        sendJson(res, 200, { parent: parentNorm, entries })
        return
      }

      if (req.method === 'GET' && pathname === '/api/claude-settings-plugins') {
        const plugins = await readSettingsPluginsField()
        sendJson(res, 200, { plugins })
        return
      }

      if (req.method === 'POST' && pathname === '/api/claude-fs/create') {
        const raw = await readBody(req)
        let body: unknown
        try {
          body = JSON.parse(raw) as unknown
        } catch {
          sendJson(res, 400, { error: '请求体必须是 JSON' })
          return
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          sendJson(res, 400, { error: '无效请求体' })
          return
        }
        const rec = body as Record<string, unknown>
        const parentRaw = typeof rec.parent === 'string' ? rec.parent : ''
        const name = typeof rec.name === 'string' ? rec.name.trim() : ''
        const type = rec.type === 'dir' || rec.type === 'file' ? rec.type : null
        if (!type || !validateClaudeCreateName(name)) {
          sendJson(res, 400, { error: '需要合法 name 与 type（dir|file）' })
          return
        }
        if (!validateClaudeParentRelative(parentRaw)) {
          sendJson(res, 400, { error: '非法 parent' })
          return
        }
        const parentNorm = normalizeClaudeParent(parentRaw)
        const relative = parentNorm.length > 0 ? `${parentNorm}/${name}` : name
        let abs: string
        try {
          abs = joinUnderClaude(relative, CLAUDE_DIR)
        } catch {
          sendJson(res, 400, { error: '非法相对路径' })
          return
        }
        try {
          await fs.stat(abs)
          sendJson(res, 409, { error: '目标已存在' })
          return
        } catch (e: unknown) {
          if (errorCode(e) !== 'ENOENT') {
            throw e
          }
        }
        if (type === 'dir') {
          await mkdirClaudeRelative(relative, CLAUDE_DIR)
        } else {
          const content = defaultNewFileContent(relative)
          await writeClaudeFile(relative, CLAUDE_DIR, content)
        }
        sendJson(res, 200, { ok: true, relativePath: relative })
        return
      }

      if (req.method === 'POST' && pathname === '/api/claude-code') {
        const raw = await readBody(req)
        let body: unknown
        try {
          body = JSON.parse(raw) as unknown
        } catch {
          sendJson(res, 400, { error: '请求体必须是 JSON' })
          return
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          sendJson(res, 400, { error: '无效请求体' })
          return
        }
        const rec = body as Record<string, unknown>
        const action = rec.action
        try {
          if (action === 'plugin-install') {
            const target = typeof rec.target === 'string' ? rec.target : ''
            const r = await runClaudeCodeAllowlisted(homedir, 'plugin-install', target)
            sendJson(res, 200, {
              ok: r.code === 0,
              exitCode: r.code,
              stdout: r.stdout,
              stderr: r.stderr,
              argvUsed: r.argvUsed,
            })
            return
          }
          if (action === 'plugin-list') {
            const r = await runClaudeCodeAllowlisted(homedir, 'plugin-list')
            sendJson(res, 200, {
              ok: r.code === 0,
              exitCode: r.code,
              stdout: r.stdout,
              stderr: r.stderr,
              argvUsed: r.argvUsed,
            })
            return
          }
          if (action === 'skill-list') {
            const r = await runClaudeCodeAllowlisted(homedir, 'skill-list')
            sendJson(res, 200, {
              ok: r.code === 0,
              exitCode: r.code,
              stdout: r.stdout,
              stderr: r.stderr,
              argvUsed: r.argvUsed,
            })
            return
          }
          if (action === 'skill-install') {
            const target = typeof rec.target === 'string' ? rec.target : ''
            const r = await runClaudeCodeAllowlisted(homedir, 'skill-install', target)
            sendJson(res, 200, {
              ok: r.code === 0,
              exitCode: r.code,
              stdout: r.stdout,
              stderr: r.stderr,
              argvUsed: r.argvUsed,
            })
            return
          }
        } catch (e: unknown) {
          sendJson(res, 400, { error: e instanceof Error ? e.message : String(e) })
          return
        }
        sendJson(res, 400, {
          error: '未知 action（支持 plugin-install、plugin-list、skill-install、skill-list）',
        })
        return
      }

      sendJson(res, 404, { error: 'not found', path: pathname })
    } catch (e: unknown) {
      const code = errorCode(e)
      if (code === 'EPOLICY') {
        sendJson(res, 403, { error: e instanceof Error ? e.message : String(e) })
        return
      }
      if (code === 'EJSON') {
        sendJson(res, 400, { error: e instanceof Error ? e.message : String(e) })
        return
      }
      if (code === 'EFBIG') {
        sendJson(res, 413, { error: e instanceof Error ? e.message : String(e) })
        return
      }
      if (code === 'EISDIR') {
        sendJson(res, 400, { error: e instanceof Error ? e.message : String(e) })
        return
      }
      if (code === 'ENOTEMPTY') {
        sendJson(res, 400, { error: '目录非空：勾选递归删除或先清空子文件' })
        return
      }
      console.error(e)
      sendJson(res, 500, { error: e instanceof Error ? e.message : String(e) })
    }
  })
}

export type StartConfigApiOptions = {
  host?: string
  /**
   * 监听端口。未传且未设置环境变量 PORT 时使用 0，由操作系统分配可用端口。
   */
  port?: number
}

export async function startConfigApi(
  options: StartConfigApiOptions = {},
): Promise<{ server: http.Server; port: number }> {
  const server = createConfigApiServer()
  const host = options.host ?? process.env.HOST ?? '127.0.0.1'
  let listenPort: number
  if (options.port !== undefined) {
    listenPort = options.port
  } else if (process.env.PORT !== undefined && process.env.PORT.trim() !== '') {
    const n = Number(process.env.PORT)
    listenPort = Number.isFinite(n) ? n : 0
  } else {
    listenPort = 0
  }

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(listenPort, host, () => resolve())
  })

  const addr = server.address()
  if (!addr || typeof addr === 'string') {
    server.close()
    throw new Error('无法取得监听地址')
  }

  return { server, port: addr.port }
}
