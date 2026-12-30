import { sseService } from '@/services/sse.service'
import { uploadExecutor } from '@/services/upload-executor'
import { downloadExecutor } from '@/services/download-executor'
import type {
  TransferTask,
  TaskStatus,
  ProgressUpdate,
  FileTransferTaskVO,
  SSEMessage,
  SSEStatusData,
} from '@/types/transfer'
import { toast } from 'sonner'
import { create } from 'zustand'
import {
  getTransferFiles,
  pauseUpload,
  resumeUpload,
  retryUpload,
  cancelUpload,
  initUpload,
  initDownload,
  clearCompletedTasks as clearCompletedTasksApi,
} from '@/api/transfer'
import { createFolder } from '@/api/file'
import { UPLOAD_LIMITS, formatFileSize, shouldFilterFile } from '@/config/upload-limits'
import { progressCalculator } from '@/utils/progress-calculator'
import { stateMachine } from '@/utils/transfer-state-machine'
import {
  buildZipBlob,
  triggerSingleBlobSave,
  type ZipInputEntry,
} from '@/utils/zip-builder'
import i18n from '@/i18n'
import { useUserStore } from './user'

interface TransferStore {
  tasks: Map<string, TransferTask>
  sseConnected: boolean
  currentSessionId: string | null
  sessionTasks: Map<string, string[]>
  fileCache: Map<string, File>
  completedActionsTriggered: Set<string>
  errorNotificationTriggered: Set<string>
  /** 文件上传完成后递增，供文件列表跨页面感知刷新 */
  fileListRefreshVersion: number

  // Getters
  getTaskList: () => TransferTask[]
  getUploadingTasks: () => TransferTask[]
  getDownloadingTasks: () => TransferTask[]
  getCompletedTasks: () => TransferTask[]
  getCurrentSessionTasks: () => TransferTask[]

  // Actions
  setSseConnected: (connected: boolean) => void
  transitionTo: (taskId: string, newStatus: TaskStatus) => boolean
  updateProgress: (taskId: string, data: ProgressUpdate) => void
  setTaskError: (taskId: string, errorMessage: string) => void
  handleSSEMessage: (message: SSEMessage) => void
  fetchTasks: () => Promise<void>
  syncTasks: () => Promise<void>
  startUploadSession: () => string
  createTask: (
    file: File,
    parentId?: string,
    sessionId?: string,
    groupMeta?: {
      batchGroupId?: string
      batchGroupName?: string
      relativePath?: string
    }
  ) => Promise<string>
  createDownloadTask: (
    file: { id: string; displayName: string; size: number },
    fileHandle?: FileSystemFileHandle,
    batchId?: string,
    batchGroupName?: string
  ) => Promise<string>
  enqueueDownloadTasks: (
    items: Array<{
      file: { id: string; displayName: string; size: number }
      fileHandle?: FileSystemFileHandle
    }>,
    options?: { zipFileName?: string }
  ) => Promise<void>
  createTasksWithDirectory: (
    files: File[],
    parentId?: string,
    sessionId?: string,
    emptyDirs?: string[]
  ) => Promise<void>
  pauseTask: (taskId: string) => Promise<void>
  resumeTask: (taskId: string) => Promise<void>
  resumeTaskWithFile: (taskId: string, file: File) => Promise<void>
  cancelTask: (taskId: string) => Promise<void>
  retryTask: (taskId: string, reselectedFile?: File) => Promise<void>
  clearCompletedTasks: () => Promise<void>
  initSSE: () => Promise<void>
  disconnectSSE: () => void
  getDisplayData: (taskId: string) => {
    progress: number
    speed: number
    remainingTime: number
  }

  // Internal methods
  triggerCompletedActions: (task: TransferTask) => void
  checkUnfinishedTasks: () => Promise<void>
  checkAndStartPolling: () => void
  startPolling: () => void
  stopPolling: () => void
  setupBeforeUnloadWarning: () => void
}

let sseMessageUnsubscribe: (() => void) | null = null
let sseConnectionUnsubscribe: (() => void) | null = null
let callbacksInitialized = false
let hasCheckedUnfinishedTasks = false
let pollingTimerId: number | null = null
let beforeUnloadWarningSetup = false
let syncTasksSeq = 0
interface PendingDownloadQueueItem {
  tempTaskId: string
  file: { id: string; displayName: string; size: number }
  fileHandle?: FileSystemFileHandle
  batchId?: string
  batchGroupName?: string
}
interface TaskGroupMeta {
  batchGroupId: string
  batchGroupName: string
  relativePath?: string
}
const TRANSFER_GROUP_META_KEY = 'free-fs-transfer-group-meta-v1'
const MAX_STORED_GROUP_META = 500

function loadGroupMetaMap(): Record<string, TaskGroupMeta> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(TRANSFER_GROUP_META_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

let groupMetaCache: Record<string, TaskGroupMeta> = loadGroupMetaMap()

function saveTaskGroupMeta(taskId: string, meta?: TaskGroupMeta) {
  if (!meta?.batchGroupId || !meta?.batchGroupName) return
  groupMetaCache[taskId] = meta
  const keys = Object.keys(groupMetaCache)
  if (keys.length > MAX_STORED_GROUP_META) {
    const trimmed: Record<string, TaskGroupMeta> = {}
    keys.slice(keys.length - MAX_STORED_GROUP_META).forEach((k) => {
      trimmed[k] = groupMetaCache[k]
    })
    groupMetaCache = trimmed
  }
  try {
    window.localStorage.setItem(
      TRANSFER_GROUP_META_KEY,
      JSON.stringify(groupMetaCache)
    )
  } catch {
    // Ignore quota errors
  }
}

function getTaskGroupMeta(taskId: string): TaskGroupMeta | undefined {
  return groupMetaCache[taskId]
}
interface BatchZipState {
  zipFileName: string
  remaining: number
  entries: ZipInputEntry[]
}
const pendingDownloadQueue: PendingDownloadQueueItem[] = []
const activeDownloadBatches = new Map<string, BatchZipState>()
const taskToBatchId = new Map<string, string>()
let isDrainingDownloadQueue = false

async function settleBatchItem(
  batchId: string | undefined,
  entry?: ZipInputEntry
): Promise<void> {
  if (!batchId) return
  const batch = activeDownloadBatches.get(batchId)
  if (!batch) return
  if (entry) {
    batch.entries.push(entry)
  }
  batch.remaining -= 1
  if (batch.remaining <= 0) {
    activeDownloadBatches.delete(batchId)
    if (batch.entries.length === 1) {
      triggerSingleBlobSave(batch.entries[0].blob, batch.entries[0].name)
    } else if (batch.entries.length > 1) {
      const zipBlob = await buildZipBlob(batch.entries)
      triggerSingleBlobSave(zipBlob, batch.zipFileName)
    }
  }
}
const POLLING_INTERVAL = 3000
const MIN_CHUNK_SIZE = 5 * 1024 * 1024
const MAX_MULTIPART_CHUNKS = 10000

function resolveEffectiveChunkSize(
  fileSize: number,
  configuredChunkSize?: number
): number {
  const base = Math.max(configuredChunkSize || MIN_CHUNK_SIZE, MIN_CHUNK_SIZE)
  if (fileSize <= 0) return base
  const minForLimit = Math.ceil(fileSize / MAX_MULTIPART_CHUNKS)
  return Math.max(base, minForLimit)
}

function createNeedReselectFileError(): Error & { code: string } {
  const err = new Error('请重新选择原文件以继续上传') as Error & {
    code: string
  }
  err.code = 'NEED_RESELECT_FILE'
  return err
}

function ensureUploadExecutorCallbacks(get: () => TransferStore): void {
  if (callbacksInitialized) return
  callbacksInitialized = true
  uploadExecutor.setCallbacks({
    onTransition: (taskId, status) => {
      get().transitionTo(taskId, status as TaskStatus)
    },
    onProgress: (taskId, data) => {
      get().updateProgress(taskId, data)
    },
    onError: (taskId, errorMessage) => {
      get().setTaskError(taskId, errorMessage)
    },
  })
  downloadExecutor.setCallbacks({
    onTransition: (taskId, status) => {
      get().transitionTo(taskId, status as TaskStatus)
    },
    onProgress: (taskId, data) => {
      get().updateProgress(taskId, data)
    },
    onError: (taskId, errorMessage) => {
      get().setTaskError(taskId, errorMessage)
    },
  })
}

function normalizeTaskStatus(
  status: FileTransferTaskVO['status']
): TaskStatus {
  return status === 'canceled' ? 'cancelled' : status
}

function convertVOToTask(vo: FileTransferTaskVO): TransferTask {
  const now = Date.now()
  const progress = vo.progress ?? 0
  const formattedProgress = Math.round(progress)
  const startMs = vo.startTime ? new Date(vo.startTime).getTime() : NaN
  const completeMs = vo.completeTime ? new Date(vo.completeTime).getTime() : NaN
  const createdAt = Number.isFinite(startMs) ? startMs : now
  const completedAt = Number.isFinite(completeMs) ? completeMs : undefined

  const groupMeta = getTaskGroupMeta(vo.taskId)

  return {
    taskId: vo.taskId,
    taskType: vo.taskType ?? 'upload',
    fileName: vo.fileName,
    fileSize: vo.fileSize,
    status: normalizeTaskStatus(vo.status),
    progress: formattedProgress,
    uploadedBytes: vo.uploadedSize ?? 0,
    speed: vo.speed ?? 0,
    remainingTime: vo.remainTime ?? 0,
    errorMessage: vo.errorMsg,
    createdAt,
    updatedAt: completedAt ?? now,
    completedAt,
    parentId: vo.parentId,
    totalChunks: vo.totalChunks,
    uploadedChunks: vo.uploadedChunks,
    chunkSize: vo.chunkSize,
    batchGroupId: groupMeta?.batchGroupId,
    batchGroupName: groupMeta?.batchGroupName,
    relativePath: groupMeta?.relativePath,
  }
}

async function drainDownloadQueue(
  get: () => TransferStore,
  set: (partial: Partial<TransferStore>) => void
): Promise<void> {
  if (isDrainingDownloadQueue) return
  isDrainingDownloadQueue = true
  try {
    while (pendingDownloadQueue.length > 0) {
      const maxConcurrent =
        useUserStore.getState().transferSetting?.concurrentDownloadQuantity || 3
      const activeDownloads = Array.from(get().tasks.values()).filter(
        (task) =>
          task.taskType === 'download' &&
          !task.taskId.startsWith('dl-queue-') &&
          ['initialized', 'downloading', 'paused'].includes(task.status)
      ).length

      if (activeDownloads >= maxConcurrent) {
        break
      }

      const nextItem = pendingDownloadQueue.shift()
      if (!nextItem) break

      // 移除占位排队项，换为真实后端任务
      const withoutTemp = new Map(get().tasks)
      withoutTemp.delete(nextItem.tempTaskId)
      set({ tasks: withoutTemp })

      try {
        await get().createDownloadTask(
          nextItem.file,
          nextItem.fileHandle,
          nextItem.batchId,
          nextItem.batchGroupName
        )
      } catch (err: any) {
        const msg =
          err?.response?.data?.msg || err?.message || '初始化下载任务失败'
        toast.error(`${nextItem.file.displayName}: ${msg}`)
        void settleBatchItem(nextItem.batchId)
      }
    }
  } finally {
    isDrainingDownloadQueue = false
  }
}

export const useTransferStore = create<TransferStore>((set, get) => ({
  tasks: new Map(),
  sseConnected: false,
  currentSessionId: null,
  sessionTasks: new Map(),
  fileCache: new Map(),
  completedActionsTriggered: new Set(),
  errorNotificationTriggered: new Set(),
  fileListRefreshVersion: 0,

  getTaskList: () => Array.from(get().tasks.values()),

  getUploadingTasks: () =>
    get()
      .getTaskList()
      .filter(
        (task) =>
          task.taskType !== 'download' &&
          [
            'idle',
            'initialized',
            'checking',
            'uploading',
            'paused',
            'merging',
          ].includes(task.status)
      ),

  getDownloadingTasks: () =>
    get()
      .getTaskList()
      .filter(
        (task) =>
          task.taskType === 'download' &&
          ['idle', 'initialized', 'downloading', 'paused'].includes(task.status)
      ),

  getCompletedTasks: () =>
    get()
      .getTaskList()
      .filter((task) =>
        ['completed', 'failed', 'cancelled'].includes(task.status)
      ),

  getCurrentSessionTasks: () => {
    const { currentSessionId, sessionTasks, tasks } = get()
    if (!currentSessionId) return []
    const taskIds = sessionTasks.get(currentSessionId) || []
    return taskIds
      .map((id) => tasks.get(id))
      .filter((task): task is TransferTask => task !== undefined)
  },

  setSseConnected: (connected) => set({ sseConnected: connected }),

  transitionTo: (taskId, newStatus) => {
    const { tasks, completedActionsTriggered } = get()
    const task = tasks.get(taskId)
    if (!task) return false

    if (task.status === newStatus) {
      if (newStatus === 'completed' && !completedActionsTriggered.has(taskId)) {
        get().triggerCompletedActions(task)
      }
      return true
    }

    const updatedTask = stateMachine.transition(task, newStatus)
    if (updatedTask) {
      const finalizedTask: TransferTask =
        newStatus === 'completed'
          ? { ...updatedTask, completedAt: updatedTask.completedAt ?? Date.now() }
          : updatedTask
      const newTasks = new Map(tasks)
      newTasks.set(taskId, finalizedTask)
      set({ tasks: newTasks })

      if (newStatus === 'completed' && !completedActionsTriggered.has(taskId)) {
        get().triggerCompletedActions(finalizedTask)
      }

      get().checkAndStartPolling()
      return true
    }

    return false
  },

  triggerCompletedActions: (task: TransferTask) => {
    const { completedActionsTriggered, fileCache, fileListRefreshVersion } =
      get()
    completedActionsTriggered.add(task.taskId)

    if (task.taskType === 'download') {
      toast.success(
        i18n.t('transfer:page.toastDownloadComplete', {
          name: task.fileName,
          defaultValue: `「${task.fileName}」下载完成`,
        })
      )
      progressCalculator.clear(task.taskId)
      void drainDownloadQueue(get, set)
      return
    }

    set({ fileListRefreshVersion: fileListRefreshVersion + 1 })

    toast.success(
      i18n.t('files:uploadPanel.toastFileComplete', { name: task.fileName })
    )

    window.dispatchEvent(
      new CustomEvent('file-upload-complete', {
        detail: { parentId: task.parentId },
      })
    )
    window.dispatchEvent(new Event('fs:quota-refresh'))

    progressCalculator.clear(task.taskId)
    fileCache.delete(task.taskId)

    if (uploadExecutor.getTaskContext(task.taskId)) {
      uploadExecutor.cancel(task.taskId)
    }
  },

  setTaskError: (taskId, errorMessage) => {
    const { tasks, errorNotificationTriggered } = get()
    const task = tasks.get(taskId)
    if (task) {
      get().transitionTo(taskId, 'failed')
      // 重新读取最新 tasks，避免用 transitionTo 之前的旧快照把 failed 覆盖回 uploading
      const latestTasks = get().tasks
      const updatedTask = latestTasks.get(taskId)
      if (updatedTask) {
        const newTasks = new Map(latestTasks)
        newTasks.set(taskId, {
          ...updatedTask,
          status: 'failed',
          errorMessage,
          updatedAt: Date.now(),
        })
        set({ tasks: newTasks })
      }

      if (!errorNotificationTriggered.has(taskId)) {
        errorNotificationTriggered.add(taskId)
        toast.error(
          task.taskType === 'download'
            ? i18n.t('transfer:page.toastDownloadFailed', {
                name: task.fileName,
                message: errorMessage,
                defaultValue: `文件 "${task.fileName}" 下载失败: ${errorMessage}`,
              })
            : i18n.t('files:uploadPanel.toastFileFailed', {
                name: task.fileName,
                message: errorMessage,
              })
        )
      }
      if (task.taskType === 'download') {
        const batchId = taskToBatchId.get(taskId)
        if (batchId) {
          taskToBatchId.delete(taskId)
          void settleBatchItem(batchId)
        }
        void drainDownloadQueue(get, set)
      }
    }
  },

  updateProgress: (taskId, data) => {
    const { tasks } = get()
    const task = tasks.get(taskId)
    if (!task) return

    const shouldUpdate = progressCalculator.update(
      taskId,
      data.uploadedBytes,
      data.totalBytes
    )

    if (shouldUpdate) {
      const displayData = progressCalculator.getDisplayData(taskId)

      const updatedTask: TransferTask = {
        ...task,
        uploadedBytes: data.uploadedBytes,
        progress: displayData.progress,
        speed: displayData.speed,
        remainingTime: displayData.remainingTime,
        updatedAt: Date.now(),
      }

      if (data.uploadedChunks !== undefined) {
        updatedTask.uploadedChunks = data.uploadedChunks
      }
      if (data.totalChunks !== undefined) {
        updatedTask.totalChunks = data.totalChunks
      }

      const newTasks = new Map(tasks)
      newTasks.set(taskId, updatedTask)
      set({ tasks: newTasks })
    }
  },

  handleSSEMessage: (message) => {
    const { type, taskId, data } = message

    switch (type) {
      case 'progress': {
        const progressData = data as any
        get().updateProgress(taskId, {
          uploadedBytes: progressData.uploadedBytes,
          totalBytes: progressData.totalBytes,
          uploadedChunks: progressData.uploadedChunks,
          totalChunks: progressData.totalChunks,
        })
        break
      }

      case 'status': {
        const statusData = data as SSEStatusData
        if (statusData.status) {
          get().transitionTo(taskId, normalizeTaskStatus(statusData.status))
        }
        break
      }

      case 'complete': {
        get().transitionTo(taskId, 'completed')
        break
      }

      case 'error': {
        const errorData = data as any
        get().setTaskError(taskId, errorData.message || '上传失败')
        break
      }

      default:
        break
    }
  },

  fetchTasks: async () => {
    try {
      const taskVOs = await getTransferFiles()

      const newTasks = new Map<string, TransferTask>()
      progressCalculator.clearAll()

      // 确保 taskVOs 是数组
      const tasks = Array.isArray(taskVOs) ? taskVOs : []

      tasks.forEach((vo) => {
        const task = convertVOToTask(vo)
        newTasks.set(task.taskId, task)
      })

      set({ tasks: newTasks })

      await get().checkUnfinishedTasks()
    } catch (error) {
      console.error('获取传输任务列表失败:', error)
      // 静默失败，不抛出错误
    }
  },

  checkUnfinishedTasks: async () => {
    if (hasCheckedUnfinishedTasks) return
    hasCheckedUnfinishedTasks = true

    const { tasks } = get()
    // 页面刷新后，仅将仍处于活跃状态的“孤儿任务”置为暂停，保留已上传分片以便断点续传（不再粗暴取消！）
    const orphanedTasks = Array.from(tasks.values()).filter(
      (task) =>
        task.status === 'idle' ||
        task.status === 'initialized' ||
        task.status === 'uploading' ||
        task.status === 'checking' ||
        task.status === 'merging'
    )

    if (orphanedTasks.length === 0) return

    const results = await Promise.allSettled(
      orphanedTasks.map(async (task) => {
        try {
          await pauseUpload(task.taskId)
          get().transitionTo(task.taskId, 'paused')
          return { success: true, taskId: task.taskId }
        } catch (error) {
          console.error('暂停遗留任务失败:', task.taskId, error)
          return { success: false, taskId: task.taskId, error }
        }
      })
    )

    const successCount = results.filter(
      (r) => r.status === 'fulfilled' && r.value.success
    ).length

    if (successCount > 0) {
      toast.info(`检测到 ${successCount} 个未完成上传任务，已自动暂停`, {
        description: '已上传分片已保留，可在传输中心重新选择原文件从断点续传',
      })
    }
  },

  syncTasks: async () => {
    const seq = ++syncTasksSeq
    try {
      const taskVOs = await getTransferFiles()
      // 丢弃过期响应，避免慢请求覆盖较新的本地/服务端状态
      if (seq !== syncTasksSeq) return

      const { tasks } = get()
      const newTasks = new Map(tasks)

      // 确保 taskVOs 是数组
      const taskList = Array.isArray(taskVOs) ? taskVOs : []

      const newlyCompletedTasks: TransferTask[] = []
      const { completedActionsTriggered } = get()

      taskList.forEach((vo) => {
        const existingTask = newTasks.get(vo.taskId)
        const newTask = convertVOToTask(vo)

        if (!existingTask) {
          newTasks.set(vo.taskId, newTask)
        } else {
          const statePriority: Record<TaskStatus, number> = {
            idle: 0,
            initialized: 1,
            checking: 2,
            paused: 3,
            uploading: 4,
            merging: 5,
            cancelled: 6,
            failed: 7,
            completed: 8,
          }

          const existingPriority = statePriority[existingTask.status] || 0
          const newPriority = statePriority[newTask.status] || 0

          if (
            newPriority > existingPriority ||
            newTask.status === 'completed' ||
            newTask.status === 'failed' ||
            newTask.status === 'cancelled'
          ) {
            newTasks.set(vo.taskId, newTask)
            if (
              newTask.status === 'completed' &&
              existingTask.status !== 'completed' &&
              !completedActionsTriggered.has(vo.taskId)
            ) {
              newlyCompletedTasks.push(newTask)
            }
          } else {
            const safeBytes = Math.max(
              existingTask.uploadedBytes,
              newTask.uploadedBytes
            )
            const safeProgress =
              existingTask.fileSize > 0
                ? Math.min(
                    100,
                    Math.max(
                      existingTask.progress,
                      Math.round((safeBytes / existingTask.fileSize) * 100)
                    )
                  )
                : existingTask.progress
            newTasks.set(vo.taskId, {
              ...existingTask,
              uploadedBytes: safeBytes,
              progress: safeProgress,
              uploadedChunks: Math.max(
                existingTask.uploadedChunks ?? 0,
                newTask.uploadedChunks ?? 0
              ),
              totalChunks: newTask.totalChunks,
            })
          }
        }
      })

      const backendTaskIds = new Set(taskList.map((vo) => vo.taskId))
      const now = Date.now()
      newTasks.forEach((task, taskId) => {
        if (!backendTaskIds.has(taskId)) {
          // 保护正在本地执行中、本地排队中或刚刚创建的任务，防止并发拉取列表时把新上传/下载任务误删
          const isLocallyActive =
            taskId.startsWith('dl-queue-') ||
            Boolean(uploadExecutor.getTaskContext(taskId)) ||
            Boolean(downloadExecutor.getTaskContext(taskId)) ||
            ([
              'idle',
              'initialized',
              'checking',
              'uploading',
              'downloading',
              'merging',
            ].includes(task.status) &&
              now - task.createdAt < 15_000)
          if (!isLocallyActive) {
            newTasks.delete(taskId)
            progressCalculator.clear(taskId)
          }
        }
      })

      set({ tasks: newTasks })

      // 轮询兜底感知到完成时（如 SSE 断连期间），同样触发完成通知与文件列表刷新
      newlyCompletedTasks.forEach((completedTask) => {
        get().triggerCompletedActions(completedTask)
      })
    } catch (error) {
      console.error('同步传输任务失败:', error)
      // 静默失败，不抛出错误
    }
  },

  startUploadSession: () => {
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    const { sessionTasks } = get()
    const newSessionTasks = new Map(sessionTasks)
    newSessionTasks.set(sessionId, [])
    set({ currentSessionId: sessionId, sessionTasks: newSessionTasks })
    return sessionId
  },

  createTask: async (file, parentId, sessionId, groupMeta) => {
    // 从用户 store 获取传输设置
    const userStore = useUserStore.getState()
    if (!userStore.transferSetting) {
      await userStore.loadTransferSetting()
    }

    const settings = userStore.transferSetting!
    const chunkSize = resolveEffectiveChunkSize(file.size, settings.chunkSize)
    const concurrency = settings.concurrentUploadQuantity

    ensureUploadExecutorCallbacks(get)

    const totalChunks = file.size === 0 ? 0 : Math.ceil(file.size / chunkSize)

    const taskId = await initUpload({
      fileName: file.name,
      fileSize: file.size,
      parentId,
      totalChunks,
      chunkSize,
      mimeType: file.type || 'application/octet-stream',
    })

    if (groupMeta?.batchGroupId && groupMeta?.batchGroupName) {
      saveTaskGroupMeta(taskId, {
        batchGroupId: groupMeta.batchGroupId,
        batchGroupName: groupMeta.batchGroupName,
        relativePath: groupMeta.relativePath,
      })
    }

    const now = Date.now()

    const task: TransferTask = {
      taskId,
      taskType: 'upload',
      fileName: file.name,
      fileSize: file.size,
      status: 'idle',
      progress: 0,
      uploadedBytes: 0,
      speed: 0,
      remainingTime: 0,
      createdAt: now,
      updatedAt: now,
      parentId,
      mimeType: file.type || 'application/octet-stream',
      totalChunks,
      uploadedChunks: 0,
      chunkSize,
      batchGroupId: groupMeta?.batchGroupId,
      batchGroupName: groupMeta?.batchGroupName,
      relativePath: groupMeta?.relativePath,
    }

    const { tasks, fileCache, sessionTasks, currentSessionId } = get()
    const newTasks = new Map(tasks)
    newTasks.set(taskId, task)

    const newFileCache = new Map(fileCache)
    newFileCache.set(taskId, file)

    const targetSessionId = sessionId || currentSessionId
    const newSessionTasks = new Map(sessionTasks)
    if (targetSessionId) {
      const sessionTaskList = newSessionTasks.get(targetSessionId) || []
      sessionTaskList.push(taskId)
      newSessionTasks.set(targetSessionId, sessionTaskList)
    }

    set({
      tasks: newTasks,
      fileCache: newFileCache,
      sessionTasks: newSessionTasks,
    })

    get().transitionTo(taskId, 'initialized')

    uploadExecutor.start(taskId, file, concurrency, chunkSize).catch(() => {
      // Silent
    })

    return taskId
  },

  createTasksWithDirectory: async (
    files,
    parentId,
    sessionId,
    emptyDirs = []
  ) => {
    interface FileWithPath {
      webkitRelativePath?: string
    }

    const filesWithPath = files as (File & FileWithPath)[]

    // ========== 限制检查 ==========
    
    // 1. 文件数量检查
    if (filesWithPath.length > UPLOAD_LIMITS.MAX_FILES) {
      toast.error(`单次最多上传 ${UPLOAD_LIMITS.MAX_FILES} 个文件，当前选择了 ${filesWithPath.length} 个`, {
        description: '建议分批上传或使用客户端'
      })
      throw new Error('文件数量超限')
    }

    // 2. 总大小检查
    const totalSize = filesWithPath.reduce((sum, file) => sum + file.size, 0)
    if (totalSize > UPLOAD_LIMITS.MAX_TOTAL_SIZE) {
      const currentSize = formatFileSize(totalSize)
      const maxSize = formatFileSize(UPLOAD_LIMITS.MAX_TOTAL_SIZE)
      toast.error(`单次上传总大小不能超过 ${maxSize}，当前为 ${currentSize}`, {
        description: '建议分批上传或使用客户端'
      })
      throw new Error('总大小超限')
    }

    // 3. 目录深度检查
    let maxDepth = 0
    let deepestPath = ''
    filesWithPath.forEach((file) => {
      const path = file.webkitRelativePath || file.name
      const depth = path.split('/').length - 1
      if (depth > maxDepth) {
        maxDepth = depth
        deepestPath = path
      }
    })
    if (maxDepth > UPLOAD_LIMITS.MAX_DEPTH) {
      toast.error(`目录层级不能超过 ${UPLOAD_LIMITS.MAX_DEPTH} 层，当前为 ${maxDepth} 层`, {
        description: `最深路径: ${deepestPath}`
      })
      throw new Error('目录深度超限')
    }

    // 4. 文件名长度检查
    const invalidFiles = filesWithPath.filter((file) => {
      const path = file.webkitRelativePath || file.name
      return file.name.length > UPLOAD_LIMITS.MAX_FILENAME_LENGTH || 
             path.length > UPLOAD_LIMITS.MAX_PATH_LENGTH
    })
    if (invalidFiles.length > 0) {
      const example = invalidFiles[0].name
      toast.error('存在文件名或路径过长的文件', {
        description: `如: ${example.substring(0, 50)}...`
      })
      throw new Error('文件名或路径过长')
    }

    // 5. 自动过滤系统文件
    const filteredFiles = filesWithPath.filter((file) => {
      const path = file.webkitRelativePath || file.name
      return !shouldFilterFile(path)
    })

    if (filteredFiles.length < filesWithPath.length) {
      const filteredCount = filesWithPath.length - filteredFiles.length
      toast.info(`已自动过滤 ${filteredCount} 个系统文件`)
    }

    if (filteredFiles.length === 0 && emptyDirs.length === 0) {
      toast.warning('没有可上传的文件')
      return
    }

    // ========== 解析目录结构 ==========
    
    const dirMap = new Map<string, string>() // path -> folderId
    const filesByDir = new Map<string, File[]>() // dirPath -> files

    // 收集所有目录路径（含空文件夹路径）
    const allDirs = new Set<string>()
    emptyDirs.forEach((rawDir) => {
      const cleaned = rawDir.replace(/^\/+|\/+$/g, '')
      if (!cleaned) return
      const parts = cleaned.split('/').filter(Boolean)
      let currentPath = ''
      for (let i = 0; i < parts.length; i++) {
        currentPath += (i > 0 ? '/' : '') + parts[i]
        allDirs.add(currentPath)
      }
    })
    filteredFiles.forEach((file) => {
      const relativePath = file.webkitRelativePath || file.name
      const pathParts = relativePath.split('/')
      
      // 如果有多级目录
      if (pathParts.length > 1) {
        let currentPath = ''
        // 遍历除了文件名之外的所有部分
        for (let i = 0; i < pathParts.length - 1; i++) {
          currentPath += (i > 0 ? '/' : '') + pathParts[i]
          allDirs.add(currentPath)
        }
        
        // 记录文件所属目录
        const dirPath = pathParts.slice(0, -1).join('/')
        if (!filesByDir.has(dirPath)) {
          filesByDir.set(dirPath, [])
        }
        filesByDir.get(dirPath)!.push(file)
      } else {
        // 根目录文件
        if (!filesByDir.has('')) {
          filesByDir.set('', [])
        }
        filesByDir.get('')!.push(file)
      }
    })

    // 按层级排序目录（确保父目录先创建）
    const sortedDirs = Array.from(allDirs).sort((a, b) => {
      const aDepth = a.split('/').length
      const bDepth = b.split('/').length
      return aDepth - bDepth
    })

    // 显示上传信息
    toast.info(`准备上传 ${filteredFiles.length} 个文件，共 ${sortedDirs.length} 个文件夹`, {
      description: `总大小: ${formatFileSize(totalSize)}`
    })

    // ========== 递归创建目录 ==========
    
    try {
      for (const dirPath of sortedDirs) {
        const pathParts = dirPath.split('/')
        const folderName = pathParts[pathParts.length - 1]
        const parentPath = pathParts.slice(0, -1).join('/')
        
        // 获取父目录 ID
        const parentFolderId = parentPath ? dirMap.get(parentPath) : parentId

        try {
          // 调用创建文件夹 API
          const result = await createFolder({
            folderName,
            parentId: parentFolderId,
          })
          
          // 保存文件夹 ID
          if (result?.id) {
            dirMap.set(dirPath, result.id)
          } else {
            throw new Error('创建文件夹成功但未返回 ID')
          }
        } catch (error) {
          console.error(`创建文件夹失败: ${dirPath}`, error)
          toast.error(`创建文件夹失败: ${folderName}`)
          throw error
        }
      }

      // ========== 分批初始化上传任务，避免千级文件瞬间并发压垮接口 ==========
      const folderGroupSeed = sessionId || `dir-${Date.now()}`
      const tasksToInit: Array<{
        file: File
        targetParentId?: string
        groupMeta?: {
          batchGroupId?: string
          batchGroupName?: string
          relativePath?: string
        }
      }> = []
      filesByDir.forEach((dirFiles, dirPath) => {
        const targetParentId = dirPath ? dirMap.get(dirPath) : parentId
        const rootFolderName = dirPath ? dirPath.split('/')[0] : undefined
        dirFiles.forEach((file) => {
          const relPath =
            (file as File & { webkitRelativePath?: string })
              .webkitRelativePath || file.name
          tasksToInit.push({
            file,
            targetParentId,
            groupMeta: rootFolderName
              ? {
                  batchGroupId: `folder-${folderGroupSeed}-${rootFolderName}`,
                  batchGroupName: rootFolderName,
                  relativePath: relPath,
                }
              : undefined,
          })
        })
      })

      const INIT_BATCH_SIZE = 5
      for (let i = 0; i < tasksToInit.length; i += INIT_BATCH_SIZE) {
        const batch = tasksToInit.slice(i, i + INIT_BATCH_SIZE)
        await Promise.all(
          batch.map(({ file, targetParentId, groupMeta }) =>
            get().createTask(file, targetParentId, sessionId, groupMeta)
          )
        )
      }
      
      toast.success(`已添加 ${filteredFiles.length} 个文件到上传队列`)
    } catch (error) {
      console.error('上传目录失败:', error)
      throw error
    }
  },

  createDownloadTask: async (file, fileHandle, batchId, batchGroupName) => {
    const userStore = useUserStore.getState()
    if (!userStore.transferSetting) {
      await userStore.loadTransferSetting()
    }
    const settings = useUserStore.getState().transferSetting
    const configuredChunkSize = settings?.chunkSize || MIN_CHUNK_SIZE
    const concurrency = settings?.concurrentDownloadQuantity || 3

    ensureUploadExecutorCallbacks(get)

    const initRes = await initDownload({
      fileId: file.id,
      chunkSize: configuredChunkSize,
    })

    if (batchId) {
      taskToBatchId.set(initRes.taskId, batchId)
      if (batchGroupName) {
        saveTaskGroupMeta(initRes.taskId, {
          batchGroupId: batchId,
          batchGroupName,
        })
      }
    }

    const now = Date.now()
    const downloadedCount = initRes.downloadedChunks?.length ?? 0
    const initialProgress =
      initRes.totalChunks > 0
        ? Math.min(100, Math.round((downloadedCount / initRes.totalChunks) * 100))
        : 0

    const task: TransferTask = {
      taskId: initRes.taskId,
      taskType: 'download',
      fileName: initRes.fileName || file.displayName,
      fileSize: initRes.fileSize ?? file.size,
      status: 'downloading',
      progress: initialProgress,
      uploadedBytes: Math.min(
        initRes.fileSize ?? file.size,
        downloadedCount * initRes.chunkSize
      ),
      speed: 0,
      remainingTime: 0,
      createdAt: now,
      updatedAt: now,
      totalChunks: initRes.totalChunks,
      uploadedChunks: downloadedCount,
      chunkSize: initRes.chunkSize,
      batchGroupId: batchId,
      batchGroupName,
    }

    const newTasks = new Map(get().tasks)
    newTasks.set(initRes.taskId, task)
    set({ tasks: newTasks })
    get().checkAndStartPolling()

    downloadExecutor
      .start({
        taskId: initRes.taskId,
        fileName: task.fileName,
        fileSize: task.fileSize,
        totalChunks: initRes.totalChunks,
        chunkSize: initRes.chunkSize,
        downloadedChunks: initRes.downloadedChunks || [],
        concurrency,
        fileHandle,
        onCompleteBlob: batchId
          ? (blob) => {
              taskToBatchId.delete(initRes.taskId)
              void settleBatchItem(batchId, {
                name: task.fileName,
                blob,
              })
            }
          : undefined,
      })
      .catch(() => {
        // Error already reported via callback
      })

    return initRes.taskId
  },

  enqueueDownloadTasks: async (items, options) => {
    if (items.length === 0) return

    const userStore = useUserStore.getState()
    if (!userStore.transferSetting) {
      await userStore.loadTransferSetting()
    }

    const now = Date.now()
    const newTasks = new Map(get().tasks)

    let batchId: string | undefined
    let batchGroupName: string | undefined
    if (options?.zipFileName && items.length > 1) {
      batchId = `dl-batch-${now}-${Math.random().toString(36).slice(2, 7)}`
      batchGroupName = options.zipFileName.replace(/\.zip$/i, '')
      activeDownloadBatches.set(batchId, {
        zipFileName: options.zipFileName,
        remaining: items.length,
        entries: [],
      })
    }

    items.forEach((item, idx) => {
      const tempTaskId = `dl-queue-${now}-${idx}-${Math.random().toString(36).slice(2, 7)}`
      pendingDownloadQueue.push({
        tempTaskId,
        file: item.file,
        fileHandle: item.fileHandle,
        batchId,
        batchGroupName,
      })
      newTasks.set(tempTaskId, {
        taskId: tempTaskId,
        taskType: 'download',
        fileName: item.file.displayName,
        fileSize: item.file.size,
        status: 'idle',
        progress: 0,
        uploadedBytes: 0,
        speed: 0,
        remainingTime: 0,
        createdAt: now + idx,
        updatedAt: now + idx,
        batchGroupId: batchId,
        batchGroupName,
      })
    })

    set({ tasks: newTasks })
    await drainDownloadQueue(get, set)
  },

  pauseTask: async (taskId) => {
    const { tasks } = get()
    const task = tasks.get(taskId)
    if (!task) throw new Error(`Task not found: ${taskId}`)

    if (task.taskType === 'download') {
      downloadExecutor.pause(taskId)
    } else {
      uploadExecutor.pause(taskId)
    }

    if (!get().transitionTo(taskId, 'paused')) {
      throw new Error(`Cannot pause task in status: ${task.status}`)
    }

    try {
      await pauseUpload(taskId)
    } catch (error) {
      get().transitionTo(taskId, task.status)
      throw error
    }
  },

  resumeTask: async (taskId) => {
    const { tasks, fileCache } = get()
    const task = tasks.get(taskId)
    if (!task) throw new Error(`Task not found: ${taskId}`)

    if (task.taskType === 'download') {
      if (!downloadExecutor.getTaskContext(taskId)) {
        throw new Error('下载会话已失效，请在文件列表中重新发起下载')
      }
      ensureUploadExecutorCallbacks(get)
      if (!get().transitionTo(taskId, 'downloading')) {
        throw new Error(`Cannot resume download task in status: ${task.status}`)
      }
      try {
        await resumeUpload(taskId)
        downloadExecutor.resume(taskId).catch(() => {
          // Silent
        })
      } catch (error) {
        get().transitionTo(taskId, task.status)
        throw error
      }
      return
    }

    const hasExecutorContext = Boolean(uploadExecutor.getTaskContext(taskId))
    const cachedFile = fileCache.get(taskId)
    if (!hasExecutorContext && !cachedFile) {
      // 页面刷新后浏览器丢失了 File 引用，必须引导用户重新选择原文件，不能只改后端状态导致假 uploading
      throw createNeedReselectFileError()
    }

    ensureUploadExecutorCallbacks(get)

    if (!get().transitionTo(taskId, 'uploading')) {
      throw new Error(`Cannot resume task in status: ${task.status}`)
    }

    try {
      await resumeUpload(taskId)
      if (hasExecutorContext) {
        uploadExecutor.resume(taskId).catch(() => {
          // Silent
        })
      } else if (cachedFile) {
        const userStore = useUserStore.getState()
        const concurrency =
          userStore.transferSetting?.concurrentUploadQuantity || 3
        const taskChunkSize =
          task.chunkSize ||
          resolveEffectiveChunkSize(
            cachedFile.size,
            userStore.transferSetting?.chunkSize
          )
        uploadExecutor
          .resumeWithFile(taskId, cachedFile, concurrency, taskChunkSize)
          .catch(() => {
            // Silent
          })
      }
    } catch (error) {
      get().transitionTo(taskId, task.status)
      throw error
    }
  },

  resumeTaskWithFile: async (taskId, file) => {
    const { tasks, fileCache } = get()
    const task = tasks.get(taskId)
    if (!task) throw new Error(`Task not found: ${taskId}`)

    if (file.size !== task.fileSize) {
      throw new Error(
        `所选文件大小不一致（期望 ${formatFileSize(task.fileSize)}，实际 ${formatFileSize(file.size)}），请选择原文件`
      )
    }

    const newFileCache = new Map(fileCache)
    newFileCache.set(taskId, file)
    set({ fileCache: newFileCache })

    await get().resumeTask(taskId)
  },

  cancelTask: async (taskId) => {
    const { tasks } = get()
    const task = tasks.get(taskId)
    if (!task) throw new Error(`Task not found: ${taskId}`)

    // 尚未向后端初始化的本地排队下载任务，直接从队列移除即可
    const queuedIdx = pendingDownloadQueue.findIndex(
      (q) => q.tempTaskId === taskId
    )
    if (queuedIdx !== -1) {
      const [removed] = pendingDownloadQueue.splice(queuedIdx, 1)
      const nextTasks = new Map(get().tasks)
      nextTasks.delete(taskId)
      set({ tasks: nextTasks })
      if (removed?.batchId) {
        void settleBatchItem(removed.batchId)
      }
      return
    }

    if (task.taskType === 'download') {
      downloadExecutor.cancel(taskId)
    } else {
      uploadExecutor.cancel(taskId)
    }

    if (!get().transitionTo(taskId, 'cancelled')) {
      throw new Error(`Cannot cancel task in status: ${task.status}`)
    }

    try {
      await cancelUpload(taskId)
      progressCalculator.clear(taskId)
      const { fileCache } = get()
      const newFileCache = new Map(fileCache)
      newFileCache.delete(taskId)
      set({ fileCache: newFileCache })
      if (task.taskType === 'download') {
        const batchId = taskToBatchId.get(taskId)
        if (batchId) {
          taskToBatchId.delete(taskId)
          void settleBatchItem(batchId)
        }
        void drainDownloadQueue(get, set)
      }
    } catch (error) {
      get().transitionTo(taskId, task.status)
      throw error
    }
  },

  retryTask: async (taskId, reselectedFile) => {
    const {
      tasks,
      fileCache,
      completedActionsTriggered,
      errorNotificationTriggered,
    } = get()
    const task = tasks.get(taskId)
    if (!task) throw new Error(`Task not found: ${taskId}`)

    if (task.status !== 'failed') {
      throw new Error(`Cannot retry task in status: ${task.status}`)
    }

    let file = fileCache.get(taskId)
    if (!file) {
      if (!reselectedFile) {
        throw createNeedReselectFileError()
      }
      if (reselectedFile.size !== task.fileSize) {
        throw new Error(
          `所选文件大小不一致（期望 ${formatFileSize(task.fileSize)}，实际 ${formatFileSize(reselectedFile.size)}），请选择原文件`
        )
      }
      file = reselectedFile
      const newFileCache = new Map(fileCache)
      newFileCache.set(taskId, file)
      set({ fileCache: newFileCache })
    }

    ensureUploadExecutorCallbacks(get)

    // 先通知后端重置失败任务（中止旧分片、清理缓存并将状态置为 initialized）
    await retryUpload(taskId)

    progressCalculator.reset(taskId)
    completedActionsTriggered.delete(taskId)
    errorNotificationTriggered.delete(taskId)

    if (!get().transitionTo(taskId, 'initialized')) {
      throw new Error('Failed to transition task to initialized state')
    }

    const latestTasks = get().tasks
    const updatedTask = latestTasks.get(taskId)
    if (updatedTask) {
      const newTasks = new Map(latestTasks)
      newTasks.set(taskId, {
        ...updatedTask,
        progress: 0,
        uploadedBytes: 0,
        uploadedChunks: 0,
        speed: 0,
        remainingTime: 0,
        errorMessage: undefined,
      })
      set({ tasks: newTasks })
    }

    const userStore = useUserStore.getState()
    const currentConcurrency =
      userStore.transferSetting?.concurrentUploadQuantity || 3
    // 沿用该任务创建时的 chunkSize，确保与后端 task.chunkSize / totalChunks 完全一致
    const taskChunkSize =
      task.chunkSize ||
      resolveEffectiveChunkSize(file.size, userStore.transferSetting?.chunkSize)
    uploadExecutor
      .start(taskId, file, currentConcurrency, taskChunkSize)
      .catch(() => {
        // Silent
      })
  },

  clearCompletedTasks: async () => {
    try {
      await clearCompletedTasksApi()

      const { tasks } = get()
      const newTasks = new Map(tasks)

      // 删除所有已完成、失败和取消的任务
      Array.from(newTasks.values()).forEach((task) => {
        if (['completed', 'failed', 'cancelled'].includes(task.status)) {
          newTasks.delete(task.taskId)
          progressCalculator.clear(task.taskId)
        }
      })

      set({ tasks: newTasks })
    } catch (error) {
      console.error('清空已完成任务失败:', error)
      throw error
    }
  },

  initSSE: async () => {
    try {
      await get().fetchTasks()

      sseService.setReconnectSyncCallback(async () => {
        await get().syncTasks()
      })

      if (sseMessageUnsubscribe) {
        sseMessageUnsubscribe()
      }
      sseMessageUnsubscribe = sseService.onMessage(get().handleSSEMessage)

      if (sseConnectionUnsubscribe) {
        sseConnectionUnsubscribe()
      }
      sseConnectionUnsubscribe = sseService.onConnectionChange((connected) => {
        get().setSseConnected(connected)
      })

      sseService.connect()

      get().checkAndStartPolling()
      get().setupBeforeUnloadWarning()
    } catch (error) {
      console.error('初始化 SSE 失败:', error)
    }
  },

  disconnectSSE: () => {
    if (sseMessageUnsubscribe) {
      sseMessageUnsubscribe()
      sseMessageUnsubscribe = null
    }

    if (sseConnectionUnsubscribe) {
      sseConnectionUnsubscribe()
      sseConnectionUnsubscribe = null
    }

    sseService.disconnect()
    get().setSseConnected(false)
    get().stopPolling()
  },

  checkAndStartPolling: () => {
    const { tasks } = get()
    const hasActiveTasks = Array.from(tasks.values()).some(
      (task) =>
        task.status === 'uploading' ||
        task.status === 'checking' ||
        task.status === 'merging'
    )

    if (hasActiveTasks && pollingTimerId === null) {
      get().startPolling()
    }
  },

  startPolling: () => {
    if (pollingTimerId !== null) return

    pollingTimerId = window.setInterval(async () => {
      const { tasks } = get()
      const activeTasks = Array.from(tasks.values()).filter(
        (task) =>
          task.status === 'uploading' ||
          task.status === 'checking' ||
          task.status === 'merging'
      )

      if (activeTasks.length === 0) {
        get().stopPolling()
        return
      }

      try {
        await get().syncTasks()
      } catch {
        // Silent
      }
    }, POLLING_INTERVAL)
  },

  stopPolling: () => {
    if (pollingTimerId !== null) {
      window.clearInterval(pollingTimerId)
      pollingTimerId = null
    }
  },

  setupBeforeUnloadWarning: () => {
    if (beforeUnloadWarningSetup) return
    beforeUnloadWarningSetup = true

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      const { tasks } = get()
      const hasUploadingTasks = Array.from(tasks.values()).some(
        (task) =>
          task.status === 'idle' ||
          task.status === 'initialized' ||
          task.status === 'uploading' ||
          task.status === 'checking' ||
          task.status === 'merging' ||
          task.status === 'paused'
      )

      if (hasUploadingTasks) {
        event.preventDefault()
        event.returnValue = '有文件正在上传，刷新后任务将暂停（已传分片会保留，可从断点恢复）'
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
  },

  getDisplayData: (taskId) => {
    return progressCalculator.getDisplayData(taskId)
  },
}))
