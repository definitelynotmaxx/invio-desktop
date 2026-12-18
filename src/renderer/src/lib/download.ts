/** Opens the native save dialog and writes an in-memory buffer. Returns true when saved. */
export async function saveBufferWithDialog(
  buffer: ArrayBuffer,
  defaultFileName: string,
  filters?: Array<{ name: string; extensions: string[] }>
): Promise<boolean> {
  const res = await window.api.dialog.saveBuffer({ defaultFileName, buffer, filters })
  return !res.canceled && Boolean(res.filePath)
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

export function base64ToText(base64: string): string {
  return new TextDecoder('utf-8').decode(new Uint8Array(base64ToArrayBuffer(base64)))
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

/** Copies text to the clipboard; resolves false when the clipboard API is unavailable. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
