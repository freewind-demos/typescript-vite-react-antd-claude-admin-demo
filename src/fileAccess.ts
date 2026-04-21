/** 使用 File System Access API 打开 JSON；不支持时返回 null，由调用方用 input[type=file] 兜底。 */
export async function openJsonWithPicker(): Promise<{
  name: string
  text: string
  handle?: FileSystemFileHandle
} | null> {
  const w = window as Window & {
    showOpenFilePicker?: (options?: object) => Promise<FileSystemFileHandle[]>
  }
  if (typeof w.showOpenFilePicker !== 'function') {
    return null
  }
  try {
    const handles = await w.showOpenFilePicker({
      types: [
        {
          description: 'JSON',
          accept: { 'application/json': ['.json'] },
        },
      ],
      multiple: false,
    })
    const handle = handles[0]
    const file = await handle.getFile()
    const text = await file.text()
    return { name: file.name, text, handle }
  } catch (e) {
    const err = e as { name?: string }
    if (err.name === 'AbortError') {
      return null
    }
    throw e
  }
}

export async function saveJson(
  text: string,
  options: { handle?: FileSystemFileHandle; suggestedName?: string },
): Promise<'written' | 'downloaded'> {
  const { handle, suggestedName } = options
  const w = window as Window & {
    showSaveFilePicker?: (options?: object) => Promise<FileSystemFileHandle>
  }

  if (handle && 'createWritable' in handle) {
    const writable = await handle.createWritable()
    await writable.write(text)
    await writable.close()
    return 'written'
  }

  if (typeof w.showSaveFilePicker === 'function') {
    try {
      const newHandle = await w.showSaveFilePicker({
        suggestedName: suggestedName ?? 'config.json',
        types: [
          {
            description: 'JSON',
            accept: { 'application/json': ['.json'] },
          },
        ],
      })
      const writable = await newHandle.createWritable()
      await writable.write(text)
      await writable.close()
      return 'written'
    } catch (e) {
      const err = e as { name?: string }
      if (err.name === 'AbortError') {
        throw e
      }
      throw e
    }
  }

  const blob = new Blob([text], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = suggestedName ?? 'claude-config.json'
  a.click()
  URL.revokeObjectURL(url)
  return 'downloaded'
}
