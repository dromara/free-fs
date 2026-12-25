import {
  checkUpload,
  uploadChunk,
  getUploadedChunks,
  mergeChunks,
} from '@/api/transfer'
import { calculateCompositeMD5, calculateBlobMD5 } from '@/utils/md5'

export interface ChunkUploadResult {
  chunkIndex: number
  success: boolean
  error?: string
  conflictStatus?: 'paused' | 'cancelled'
}

interface UploadTaskContext {
  taskId: string
  file: File
  totalChunks: number
  chunkSize: number
  uploadedChunks: Set<number>
  chunkMd5s: Map<number, string>
  inFlightBytes: Map<number, number>
  isPaused: boolean
  isCancelled: boolean
  activeUploads: Map<number, AbortController>
  retryCount: Map<number, number>
  concurrency: number
}

export interface ProgressUpdateData {
  uploadedBytes: number
  totalBytes: number
  uploadedChunks: number
  totalChunks: number
}

export interface UploadExecutorCallbacks {
  onTransition: (taskId: string, status: string) => void
  onProgress: (taskId: string, data: ProgressUpdateData) => void
  onError: (taskId: string, errorMessage: string) => void
}

function getTaskConflictState(error: unknown): 'paused' | 'cancelled' | null {
  if (!error || typeof error !== 'object') return null
  const err = error as {
    code?: number
    message?: string
    response?: { status?: number; data?: { code?: number; msg?: string } }
  }
  const code = err.code ?? err.response?.data?.code ?? err.response?.status
  const msg = (err.message || err.response?.data?.msg || '').toUpperCase()
  if (code === 409 || msg.includes('TASK_PAUSED') || msg.includes('TASK_CANCELED')) {
    if (msg.includes('CANCEL')) return 'cancelled'
    return 'paused'
  }
  return null
}

function isNetworkError(error: unknown): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase()
    return (
      message.includes('network') ||
      message.includes('timeout') ||
      message.includes('abort') ||
      message.includes('connection') ||
      message.includes('fetch')
    )
  }
  return false
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

class UploadExecutor {
  private static instance: UploadExecutor | null = null
  public readonly CHUNK_SIZE = 5 * 1024 * 1024
  public readonly MIN_CHUNK_SIZE = 5 * 1024 * 1024
  public readonly DEFAULT_CONCURRENCY = 3
  public readonly MAX_CONCURRENT_FILES = 3
  public readonly MAX_RETRY_COUNT = 3
  private readonly RETRY_BASE_DELAY = 1000
  private taskContexts = new Map<string, UploadTaskContext>()
  private activeFileTasks = new Set<string>()
  private pendingFileQueue: Array<{ taskId: string; resolve: (acquired: boolean) => void }> = []
  private concurrency = this.DEFAULT_CONCURRENCY
  private callbacks: UploadExecutorCallbacks | null = null

  public static getInstance(): UploadExecutor {
    if (!UploadExecutor.instance) {
      UploadExecutor.instance = new UploadExecutor()
    }
    return UploadExecutor.instance
  }

  public setCallbacks(callbacks: UploadExecutorCallbacks): void {
    this.callbacks = callbacks
  }

  public setConcurrency(concurrency: number): void {
    this.concurrency = Math.max(1, concurrency)
  }

  public getConcurrency(): number {
    return this.concurrency
  }

  public calculateChunkCount(fileSize: number, chunkSize: number): number {
    return Math.ceil(fileSize / chunkSize)
  }

  private acquireFileSlot(taskId: string): Promise<boolean> {
    if (this.activeFileTasks.has(taskId)) {
      return Promise.resolve(true)
    }
    if (this.activeFileTasks.size < this.MAX_CONCURRENT_FILES) {
      this.activeFileTasks.add(taskId)
      return Promise.resolve(true)
    }
    return new Promise((resolve) => {
      this.pendingFileQueue.push({ taskId, resolve })
    })
  }

  private releaseFileSlot(taskId: string): void {
    this.activeFileTasks.delete(taskId)
    while (
      this.activeFileTasks.size < this.MAX_CONCURRENT_FILES &&
      this.pendingFileQueue.length > 0
    ) {
      const next = this.pendingFileQueue.shift()!
      const ctx = this.taskContexts.get(next.taskId)
      if (!ctx || ctx.isPaused || ctx.isCancelled) {
        next.resolve(false)
        continue
      }
      this.activeFileTasks.add(next.taskId)
      next.resolve(true)
    }
  }

  private removeFromPendingQueue(taskId: string): void {
    const remaining: typeof this.pendingFileQueue = []
    for (const item of this.pendingFileQueue) {
      if (item.taskId === taskId) {
        item.resolve(false)
      } else {
        remaining.push(item)
      }
    }
    this.pendingFileQueue = remaining
  }

  private async triggerMergeFallback(taskId: string): Promise<void> {
    try {
      const fileId = await mergeChunks(taskId)
      if (fileId) {
        this.notifyTransition(taskId, 'completed')
        this.cleanup(taskId)
      }
    } catch (error) {
      // 自动合并可能已在执行中或已完成，交由 SSE / 轮询收敛状态
      const msg = error instanceof Error ? error.message : ''
      if (msg && !msg.includes('合并中') && !msg.includes('status')) {
        console.debug('合并兜底请求返回:', taskId, msg)
      }
    }
  }

  public async start(
    taskId: string,
    file: File,
    concurrency?: number,
    chunkSize?: number
  ): Promise<void> {
    const taskChunkSize = Math.max(chunkSize ?? this.CHUNK_SIZE, this.MIN_CHUNK_SIZE)
    const totalChunks = this.calculateChunkCount(file.size, taskChunkSize)
    const taskConcurrency = concurrency ?? this.concurrency

    const context: UploadTaskContext = {
      taskId,
      file,
      totalChunks,
      chunkSize: taskChunkSize,
      uploadedChunks: new Set(),
      chunkMd5s: new Map(),
      inFlightBytes: new Map(),
      isPaused: false,
      isCancelled: false,
      activeUploads: new Map(),
      retryCount: new Map(),
      concurrency: taskConcurrency,
    }

    this.taskContexts.set(taskId, context)

    const acquired = await this.acquireFileSlot(taskId)
    if (!acquired || context.isCancelled || context.isPaused) {
      return
    }

    try {
      this.notifyTransition(taskId, 'checking')

      const { fileMd5, chunkMd5s } = await calculateCompositeMD5(file, taskChunkSize)
      context.chunkMd5s = chunkMd5s

      if (context.isCancelled || context.isPaused) {
        return
      }

      const checkResult = await checkUpload({
        taskId,
        fileMd5,
        fileName: file.name,
      })

      if (checkResult.isQuickUpload) {
        this.notifyTransition(taskId, 'completed')
        this.cleanup(taskId)
        return
      }

      const uploadedChunks = await getUploadedChunks(taskId)
      const uploadedChunksList = uploadedChunks || []
      uploadedChunksList.forEach((index) => context.uploadedChunks.add(index))

      this.notifyProgress(taskId, context)

      this.notifyTransition(taskId, 'uploading')

      await this.uploadChunks(context)

      if (context.isCancelled) {
        return
      }

      if (context.isPaused) {
        return
      }

      if (context.uploadedChunks.size === totalChunks) {
        this.notifyTransition(taskId, 'merging')
        void this.triggerMergeFallback(taskId)
      }
    } catch (error) {
      if (isNetworkError(error)) {
        this.notifyTransition(taskId, 'paused')
      } else {
        const errorMessage = error instanceof Error ? error.message : '上传失败'
        this.notifyError(taskId, errorMessage)
      }
    } finally {
      this.releaseFileSlot(taskId)
    }
  }

  public pause(taskId: string): void {
    const context = this.taskContexts.get(taskId)
    if (!context) return
    context.isPaused = true
    this.removeFromPendingQueue(taskId)
    // 立即中止在途分片请求并清零在途字节，避免暂停后后台继续上传
    context.activeUploads.forEach((controller) => {
      controller.abort()
    })
    context.activeUploads.clear()
    context.inFlightBytes.clear()
  }

  public async resumeWithFile(
    taskId: string,
    file: File,
    concurrency?: number,
    chunkSize?: number
  ): Promise<void> {
    const taskChunkSize = Math.max(chunkSize ?? this.CHUNK_SIZE, this.MIN_CHUNK_SIZE)
    const totalChunks = this.calculateChunkCount(file.size, taskChunkSize)
    const taskConcurrency = concurrency ?? this.concurrency

    const context: UploadTaskContext = {
      taskId,
      file,
      totalChunks,
      chunkSize: taskChunkSize,
      uploadedChunks: new Set(),
      chunkMd5s: new Map(),
      inFlightBytes: new Map(),
      isPaused: false,
      isCancelled: false,
      activeUploads: new Map(),
      retryCount: new Map(),
      concurrency: taskConcurrency,
    }
    this.taskContexts.set(taskId, context)
    return this.resume(taskId)
  }

  public async resume(taskId: string): Promise<void> {
    const context = this.taskContexts.get(taskId)
    if (!context) return

    context.isPaused = false

    const acquired = await this.acquireFileSlot(taskId)
    if (!acquired || context.isCancelled || context.isPaused) {
      return
    }

    try {
      const backendUploadedChunks = await getUploadedChunks(taskId)
      const uploadedChunksList = backendUploadedChunks || []

      context.uploadedChunks.clear()
      uploadedChunksList.forEach((index) => context.uploadedChunks.add(index))

      this.notifyProgress(taskId, context)

      await this.uploadChunks(context)

      if (context.isCancelled || context.isPaused) {
        return
      }

      if (context.uploadedChunks.size === context.totalChunks) {
        this.notifyTransition(taskId, 'merging')
        void this.triggerMergeFallback(taskId)
      } else {
        throw new Error(
          `分片不完整：已上传 ${context.uploadedChunks.size}/${context.totalChunks}`
        )
      }
    } catch (error) {
      if (isNetworkError(error)) {
        this.notifyTransition(taskId, 'paused')
      } else {
        const errorMessage = error instanceof Error ? error.message : '上传失败'
        this.notifyError(taskId, errorMessage)
      }
    } finally {
      this.releaseFileSlot(taskId)
    }
  }

  public cancel(taskId: string): void {
    const context = this.taskContexts.get(taskId)
    if (!context) return

    context.isCancelled = true
    context.isPaused = false
    this.removeFromPendingQueue(taskId)

    context.activeUploads.forEach((controller) => {
      controller.abort()
    })
    context.activeUploads.clear()

    this.cleanup(taskId)
    this.releaseFileSlot(taskId)
  }

  public isRunning(taskId: string): boolean {
    const context = this.taskContexts.get(taskId)
    return context !== undefined && !context.isPaused && !context.isCancelled
  }

  public getTaskContext(taskId: string): UploadTaskContext | undefined {
    return this.taskContexts.get(taskId)
  }

  public clearAll(): void {
    this.taskContexts.forEach((context) => {
      context.activeUploads.forEach((controller) => {
        controller.abort()
      })
    })
    this.taskContexts.clear()
  }

  private notifyTransition(taskId: string, status: string): void {
    if (this.callbacks?.onTransition) {
      this.callbacks.onTransition(taskId, status)
    }
  }

  private notifyProgress(taskId: string, context: UploadTaskContext): void {
    if (!this.callbacks?.onProgress) return

    const { file, totalChunks, uploadedChunks, inFlightBytes, chunkSize } = context

    let uploadedBytes = 0
    uploadedChunks.forEach((chunkIndex) => {
      const start = chunkIndex * chunkSize
      const end = Math.min(start + chunkSize, file.size)
      uploadedBytes += end - start
    })

    inFlightBytes.forEach((loaded, chunkIndex) => {
      if (!uploadedChunks.has(chunkIndex)) {
        const start = chunkIndex * chunkSize
        const chunkLen = Math.min(start + chunkSize, file.size) - start
        uploadedBytes += Math.min(loaded, chunkLen)
      }
    })

    uploadedBytes = Math.min(uploadedBytes, file.size)

    this.callbacks.onProgress(taskId, {
      uploadedBytes,
      totalBytes: file.size,
      uploadedChunks: uploadedChunks.size,
      totalChunks,
    })
  }

  private notifyError(taskId: string, errorMessage: string): void {
    if (this.callbacks?.onError) {
      this.callbacks.onError(taskId, errorMessage)
    }
  }

  private async uploadChunks(context: UploadTaskContext): Promise<void> {
    const { taskId, totalChunks, uploadedChunks, concurrency } = context

    const chunksToUpload: number[] = []
    for (let i = 0; i < totalChunks; i += 1) {
      if (!uploadedChunks.has(i)) {
        chunksToUpload.push(i)
      }
    }

    if (chunksToUpload.length === 0) return

    let currentIndex = 0

    const uploadWorker = async (): Promise<void> => {
      while (currentIndex < chunksToUpload.length) {
        if (context.isPaused || context.isCancelled) {
          break
        }

        const localIndex = currentIndex
        currentIndex += 1

        const chunkIndex = chunksToUpload[localIndex]

        const result = await this.uploadChunkWithRetry(
          context,
          context.file,
          chunkIndex
        )

        if (result.success) {
          uploadedChunks.add(chunkIndex)
          this.notifyProgress(taskId, context)
        } else if (result.conflictStatus) {
          break
        } else if (!context.isCancelled && !context.isPaused) {
          throw new Error(result.error || `分片 ${chunkIndex} 上传失败`)
        }
      }
    }

    const workerCount = Math.min(concurrency, chunksToUpload.length)
    const workers = Array.from({ length: workerCount }, () => uploadWorker())

    await Promise.all(workers)
  }

  private async uploadChunkWithRetry(
    context: UploadTaskContext,
    file: File,
    chunkIndex: number
  ): Promise<ChunkUploadResult> {
    const { taskId, chunkSize } = context
    let retryCount = context.retryCount.get(chunkIndex) || 0

    const start = chunkIndex * chunkSize
    const end = Math.min(start + chunkSize, file.size)
    const chunkBlob = file.slice(start, end)
    // 优先复用预校验阶段计算过的分片 MD5，避免重复哈希浪费 CPU
    const chunkMd5 =
      context.chunkMd5s.get(chunkIndex) || (await calculateBlobMD5(chunkBlob))
    context.chunkMd5s.set(chunkIndex, chunkMd5)

    while (retryCount <= this.MAX_RETRY_COUNT) {
      if (context.isPaused || context.isCancelled) {
        return { chunkIndex, success: false, error: '任务已暂停或取消' }
      }

      try {
        const abortController = new AbortController()
        context.activeUploads.set(chunkIndex, abortController)

        await uploadChunk(
          chunkBlob,
          taskId,
          chunkIndex,
          chunkMd5,
          abortController.signal,
          (loaded) => {
            if (!context.isPaused && !context.isCancelled) {
              context.inFlightBytes.set(chunkIndex, loaded)
              this.notifyProgress(taskId, context)
            }
          }
        )

        context.activeUploads.delete(chunkIndex)
        context.inFlightBytes.delete(chunkIndex)
        context.retryCount.delete(chunkIndex)

        return { chunkIndex, success: true }
      } catch (error) {
        context.activeUploads.delete(chunkIndex)
        context.inFlightBytes.delete(chunkIndex)

        const conflictStatus = getTaskConflictState(error)
        if (conflictStatus) {
          if (conflictStatus === 'cancelled') {
            context.isCancelled = true
          } else {
            context.isPaused = true
          }
          context.activeUploads.forEach((controller) => {
            controller.abort()
          })
          context.activeUploads.clear()
          context.inFlightBytes.clear()
          this.notifyTransition(taskId, conflictStatus)
          return {
            chunkIndex,
            success: false,
            conflictStatus,
            error: conflictStatus === 'cancelled' ? '任务已取消' : '任务已暂停',
          }
        }

        if (context.isCancelled || context.isPaused) {
          return { chunkIndex, success: false, error: '任务已暂停或取消' }
        }

        retryCount += 1
        context.retryCount.set(chunkIndex, retryCount)

        if (retryCount <= this.MAX_RETRY_COUNT) {
          const delay = this.RETRY_BASE_DELAY * 2 ** (retryCount - 1)
          await sleep(delay)
        } else {
          const errorMessage =
            error instanceof Error ? error.message : '上传失败'
          return {
            chunkIndex,
            success: false,
            error: `分片 ${chunkIndex} 上传失败（已重试 ${this.MAX_RETRY_COUNT} 次）: ${errorMessage}`,
          }
        }
      }
    }

    return {
      chunkIndex,
      success: false,
      error: `分片 ${chunkIndex} 上传失败`,
    }
  }

  private cleanup(taskId: string): void {
    this.taskContexts.delete(taskId)
  }
}

export const uploadExecutor = UploadExecutor.getInstance()
