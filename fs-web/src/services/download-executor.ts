import { downloadChunk } from '@/api/transfer'
import type { ProgressUpdate, TaskStatus } from '@/types/transfer'

export interface DownloadExecutorCallbacks {
  onTransition: (taskId: string, status: TaskStatus) => void
  onProgress: (taskId: string, data: ProgressUpdate) => void
  onError: (taskId: string, errorMessage: string) => void
}

interface DownloadTaskContext {
  taskId: string
  fileName: string
  fileSize: number
  totalChunks: number
  chunkSize: number
  concurrency: number
  downloadedChunks: Set<number>
  /** In-memory chunk buffers (used when File System Access API is unavailable) */
  memoryBuffers: Array<ArrayBuffer | null> | null
  /** Streaming writable handle (Chrome/Edge File System Access API) */
  writable: FileSystemWritableFileStream | null
  /** Optional collector callback (e.g. batch ZIP packaging) */
  onCompleteBlob?: (blob: Blob) => void
  /** Serialized write queue for FileSystemWritableFileStream */
  writeChain: Promise<void>
  paused: boolean
  cancelled: boolean
  abortControllers: Set<AbortController>
  inFlightBytes: Map<number, number>
  completedBytes: number
}

const MAX_CHUNK_RETRIES = 3

function getChunkExpectedSize(
  chunkIndex: number,
  chunkSize: number,
  fileSize: number
): number {
  const start = chunkIndex * chunkSize
  const end = Math.min(start + chunkSize, fileSize)
  return Math.max(0, end - start)
}

function triggerBlobDownload(chunks: ArrayBuffer[], fileName: string) {
  const blob = new Blob(chunks, { type: 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

class DownloadExecutor {
  private contexts = new Map<string, DownloadTaskContext>()
  private callbacks: DownloadExecutorCallbacks | null = null

  setCallbacks(callbacks: DownloadExecutorCallbacks) {
    this.callbacks = callbacks
  }

  getTaskContext(taskId: string): DownloadTaskContext | undefined {
    return this.contexts.get(taskId)
  }

  async start(params: {
    taskId: string
    fileName: string
    fileSize: number
    totalChunks: number
    chunkSize: number
    downloadedChunks?: number[]
    concurrency?: number
    fileHandle?: FileSystemFileHandle
    onCompleteBlob?: (blob: Blob) => void
  }): Promise<void> {
    const {
      taskId,
      fileName,
      fileSize,
      totalChunks,
      chunkSize,
      downloadedChunks = [],
      concurrency = 3,
      fileHandle,
      onCompleteBlob,
    } = params

    let writable: FileSystemWritableFileStream | null = null
    if (fileHandle) {
      writable = await fileHandle.createWritable()
    }

    const doneSet = new Set<number>(downloadedChunks)
    let completedBytes = 0
    for (const idx of doneSet) {
      completedBytes += getChunkExpectedSize(idx, chunkSize, fileSize)
    }

    const ctx: DownloadTaskContext = {
      taskId,
      fileName,
      fileSize,
      totalChunks,
      chunkSize,
      concurrency: Math.max(1, Math.min(concurrency, 4)),
      downloadedChunks: doneSet,
      memoryBuffers: writable ? null : new Array(totalChunks).fill(null),
      writable,
      onCompleteBlob,
      writeChain: Promise.resolve(),
      paused: false,
      cancelled: false,
      abortControllers: new Set(),
      inFlightBytes: new Map(),
      completedBytes,
    }

    this.contexts.set(taskId, ctx)
    await this.runQueue(ctx)
  }

  pause(taskId: string) {
    const ctx = this.contexts.get(taskId)
    if (!ctx) return
    ctx.paused = true
    for (const ctrl of ctx.abortControllers) {
      ctrl.abort()
    }
    ctx.abortControllers.clear()
    ctx.inFlightBytes.clear()
  }

  async resume(taskId: string): Promise<void> {
    const ctx = this.contexts.get(taskId)
    if (!ctx || ctx.cancelled) return
    ctx.paused = false
    await this.runQueue(ctx)
  }

  cancel(taskId: string) {
    const ctx = this.contexts.get(taskId)
    if (!ctx) return
    ctx.cancelled = true
    ctx.paused = false
    for (const ctrl of ctx.abortControllers) {
      ctrl.abort()
    }
    ctx.abortControllers.clear()
    ctx.inFlightBytes.clear()
    if (ctx.writable) {
      const w = ctx.writable
      ctx.writable = null
      w.abort().catch(() => {
        // Ignore abort errors
      })
    }
    ctx.memoryBuffers = null
    this.contexts.delete(taskId)
  }

  private emitProgress(ctx: DownloadTaskContext) {
    let inflight = 0
    for (const bytes of ctx.inFlightBytes.values()) {
      inflight += bytes
    }
    const downloadedBytes = Math.min(ctx.fileSize, ctx.completedBytes + inflight)
    this.callbacks?.onProgress(ctx.taskId, {
      uploadedBytes: downloadedBytes,
      totalBytes: ctx.fileSize,
      uploadedChunks: ctx.downloadedChunks.size,
      totalChunks: ctx.totalChunks,
    })
  }

  private async runQueue(ctx: DownloadTaskContext): Promise<void> {
    const pendingIndices: number[] = []
    for (let i = 0; i < ctx.totalChunks; i++) {
      if (!ctx.downloadedChunks.has(i)) {
        pendingIndices.push(i)
      }
    }

    // Empty file or all chunks already downloaded
    if (pendingIndices.length === 0) {
      await this.finalize(ctx)
      return
    }

    let cursor = 0
    let fatalError: Error | null = null

    const worker = async () => {
      while (!ctx.paused && !ctx.cancelled && !fatalError) {
        const nextPos = cursor++
        if (nextPos >= pendingIndices.length) return
        const chunkIndex = pendingIndices[nextPos]

        try {
          await this.downloadSingleChunkWithRetry(ctx, chunkIndex)
        } catch (err: any) {
          if (ctx.paused || ctx.cancelled) return
          fatalError = err instanceof Error ? err : new Error(String(err))
          for (const ctrl of ctx.abortControllers) {
            ctrl.abort()
          }
          return
        }
      }
    }

    const workerCount = Math.min(ctx.concurrency, pendingIndices.length)
    await Promise.all(Array.from({ length: workerCount }, () => worker()))

    if (ctx.cancelled || ctx.paused) return

    if (fatalError) {
      this.cleanupWritableOnFailure(ctx)
      this.callbacks?.onError(
        ctx.taskId,
        fatalError.message || '下载分片失败'
      )
      this.contexts.delete(ctx.taskId)
      return
    }

    if (ctx.downloadedChunks.size >= ctx.totalChunks) {
      await this.finalize(ctx)
    }
  }

  private async downloadSingleChunkWithRetry(
    ctx: DownloadTaskContext,
    chunkIndex: number
  ): Promise<void> {
    let lastError: unknown = null

    for (let attempt = 1; attempt <= MAX_CHUNK_RETRIES; attempt++) {
      if (ctx.paused || ctx.cancelled) return

      const controller = new AbortController()
      ctx.abortControllers.add(controller)

      try {
        const response = await downloadChunk(
          ctx.taskId,
          chunkIndex,
          controller.signal,
          (loadedBytes) => {
            if (ctx.paused || ctx.cancelled) return
            ctx.inFlightBytes.set(chunkIndex, loadedBytes)
            this.emitProgress(ctx)
          }
        )

        const data = (response as any)?.data ?? response
        const buffer: ArrayBuffer =
          data instanceof ArrayBuffer
            ? data
            : data instanceof Blob
              ? await data.arrayBuffer()
              : new ArrayBuffer(0)

        if (ctx.paused || ctx.cancelled) return

        if (ctx.writable) {
          const position = chunkIndex * ctx.chunkSize
          const writeTask = ctx.writeChain.then(async () => {
            if (!ctx.writable || ctx.cancelled) return
            await ctx.writable.write({
              type: 'write',
              position,
              data: buffer,
            })
          })
          ctx.writeChain = writeTask.catch(() => {
            // Propagated by awaiting writeTask below
          })
          await writeTask
        } else if (ctx.memoryBuffers) {
          ctx.memoryBuffers[chunkIndex] = buffer
        }

        ctx.inFlightBytes.delete(chunkIndex)
        ctx.downloadedChunks.add(chunkIndex)
        ctx.completedBytes += buffer.byteLength
        this.emitProgress(ctx)
        return
      } catch (err: any) {
        ctx.inFlightBytes.delete(chunkIndex)
        if (
          ctx.paused ||
          ctx.cancelled ||
          err?.code === 'ERR_CANCELED' ||
          err?.name === 'AbortError'
        ) {
          return
        }
        lastError = err
        if (attempt < MAX_CHUNK_RETRIES) {
          await new Promise((r) => setTimeout(r, 600 * attempt))
        }
      } finally {
        ctx.abortControllers.delete(controller)
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('下载分片失败')
  }

  private async finalize(ctx: DownloadTaskContext): Promise<void> {
    try {
      await ctx.writeChain
      if (ctx.cancelled) return

      if (ctx.writable) {
        const w = ctx.writable
        ctx.writable = null
        await w.close()
      } else if (ctx.memoryBuffers) {
        const validBuffers = ctx.memoryBuffers.filter(
          (b): b is ArrayBuffer => b !== null
        )
        if (ctx.onCompleteBlob) {
          const blob = new Blob(validBuffers, {
            type: 'application/octet-stream',
          })
          ctx.onCompleteBlob(blob)
        } else {
          triggerBlobDownload(validBuffers, ctx.fileName)
        }
        ctx.memoryBuffers = null
      }

      this.callbacks?.onProgress(ctx.taskId, {
        uploadedBytes: ctx.fileSize,
        totalBytes: ctx.fileSize,
        uploadedChunks: ctx.totalChunks,
        totalChunks: ctx.totalChunks,
      })
      this.callbacks?.onTransition(ctx.taskId, 'completed')
    } catch (err: any) {
      this.cleanupWritableOnFailure(ctx)
      this.callbacks?.onError(
        ctx.taskId,
        err?.message || '保存下载文件失败'
      )
    } finally {
      this.contexts.delete(ctx.taskId)
    }
  }

  private cleanupWritableOnFailure(ctx: DownloadTaskContext) {
    if (ctx.writable) {
      const w = ctx.writable
      ctx.writable = null
      w.abort().catch(() => {
        // Ignore
      })
    }
    ctx.memoryBuffers = null
  }
}

export const downloadExecutor = new DownloadExecutor()
