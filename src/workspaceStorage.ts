const KEY = 'claude-admin-workspace-v1'

export type StoredWorkspaceV1 =
  | { v: 1; kind: 'preset'; presetId: string }
  | { v: 1; kind: 'path'; absolutePath: string }

export function readStoredWorkspace(): StoredWorkspaceV1 | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) {
      return null
    }
    const j = JSON.parse(raw) as unknown
    if (!j || typeof j !== 'object') {
      return null
    }
    const o = j as Record<string, unknown>
    if (o.v !== 1) {
      return null
    }
    if (o.kind === 'preset' && typeof o.presetId === 'string') {
      return { v: 1, kind: 'preset', presetId: o.presetId }
    }
    if (o.kind === 'path' && typeof o.absolutePath === 'string') {
      return { v: 1, kind: 'path', absolutePath: o.absolutePath }
    }
  } catch {
    /* ignore */
  }
  return null
}

export function writeStoredWorkspace(entry: StoredWorkspaceV1): void {
  localStorage.setItem(KEY, JSON.stringify(entry))
}

export function clearStoredWorkspace(): void {
  localStorage.removeItem(KEY)
}
