/**
 * 轻量零依赖标准 ZIP（STORE 模式 + CRC32 + UTF-8 文件名标记）打包工具
 * 用于多文件批量下载时合并为单个压缩包，避免浏览器多次弹出保存位置对话框。
 */

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function getDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear())
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f)
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f)
  return { dosTime, dosDate }
}

function deduplicateName(rawName: string, used: Map<string, number>): string {
  const safe = (rawName || 'file').replace(/[\\/:*?"<>|]/g, '_')
  const count = used.get(safe) || 0
  used.set(safe, count + 1)
  if (count === 0) return safe
  const dotIdx = safe.lastIndexOf('.')
  return dotIdx > 0
    ? `${safe.slice(0, dotIdx)} (${count})${safe.slice(dotIdx)}`
    : `${safe} (${count})`
}

export interface ZipInputEntry {
  name: string
  blob: Blob
}

export async function buildZipBlob(entries: ZipInputEntry[]): Promise<Blob> {
  const encoder = new TextEncoder()
  const { dosTime, dosDate } = getDosDateTime(new Date())
  const usedNames = new Map<string, number>()

  const localParts: BlobPart[] = []
  const centralParts: BlobPart[] = []
  let offset = 0

  for (const entry of entries) {
    const fileName = deduplicateName(entry.name, usedNames)
    const nameBytes = encoder.encode(fileName)
    const dataBuf = await entry.blob.arrayBuffer()
    const dataBytes = new Uint8Array(dataBuf)
    const crc = crc32(dataBytes)
    const size = dataBytes.byteLength

    // Local File Header (30 bytes + filename)
    const localHeader = new ArrayBuffer(30)
    const lv = new DataView(localHeader)
    lv.setUint32(0, 0x04034b50, true) // signature
    lv.setUint16(4, 20, true) // version needed
    lv.setUint16(6, 0x0800, true) // UTF-8 flag
    lv.setUint16(8, 0, true) // compression: STORE
    lv.setUint16(10, dosTime, true)
    lv.setUint16(12, dosDate, true)
    lv.setUint32(14, crc, true)
    lv.setUint32(18, size, true)
    lv.setUint32(22, size, true)
    lv.setUint16(26, nameBytes.length, true)
    lv.setUint16(28, 0, true) // extra len

    localParts.push(localHeader, nameBytes, dataBytes)

    // Central Directory Header (46 bytes + filename)
    const centralHeader = new ArrayBuffer(46)
    const cv = new DataView(centralHeader)
    cv.setUint32(0, 0x02014b50, true) // signature
    cv.setUint16(4, 20, true) // version made by
    cv.setUint16(6, 20, true) // version needed
    cv.setUint16(8, 0x0800, true) // UTF-8 flag
    cv.setUint16(10, 0, true) // STORE
    cv.setUint16(12, dosTime, true)
    cv.setUint16(14, dosDate, true)
    cv.setUint32(16, crc, true)
    cv.setUint32(20, size, true)
    cv.setUint32(24, size, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint16(30, 0, true) // extra len
    cv.setUint16(32, 0, true) // comment len
    cv.setUint16(34, 0, true) // disk start
    cv.setUint16(36, 0, true) // internal attrs
    cv.setUint32(38, 0, true) // external attrs
    cv.setUint32(42, offset, true) // local header offset

    centralParts.push(centralHeader, nameBytes)
    offset += 30 + nameBytes.length + size
  }

  let centralSize = 0
  for (const part of centralParts) {
    centralSize +=
      part instanceof ArrayBuffer
        ? part.byteLength
        : (part as Uint8Array).byteLength
  }

  // End of Central Directory Record (22 bytes)
  const eocd = new ArrayBuffer(22)
  const ev = new DataView(eocd)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(4, 0, true)
  ev.setUint16(6, 0, true)
  ev.setUint16(8, entries.length, true)
  ev.setUint16(10, entries.length, true)
  ev.setUint32(12, centralSize, true)
  ev.setUint32(16, offset, true)
  ev.setUint16(20, 0, true)

  return new Blob([...localParts, ...centralParts, eocd], {
    type: 'application/zip',
  })
}

export function triggerSingleBlobSave(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 15_000)
}
