/**
 * 进度计算器 - 负责平滑计算和展示上传进度、速度、剩余时间
 */

interface SpeedSample {
  timestamp: number
  bytes: number
}

interface TaskProgressData {
  uploadedBytes: number
  totalBytes: number
  lastProgress: number
  lastUpdateTime: number
  speedCalculator: SlidingWindowSpeed
}

export interface DisplayData {
  progress: number
  speed: number
  remainingTime: number
}

export class SlidingWindowSpeed {
  private samples: SpeedSample[] = []
  private readonly windowSize: number

  constructor(windowSize = 5000) {
    this.windowSize = windowSize
  }

  addSample(bytes: number): void {
    const now = Date.now()
    this.samples.push({ timestamp: now, bytes })
    this.samples = this.samples.filter(
      (s) => now - s.timestamp < this.windowSize
    )
  }

  getSpeed(): number {
    if (this.samples.length < 2) return 0

    const first = this.samples[0]
    const last = this.samples[this.samples.length - 1]
    const timeDiff = (last.timestamp - first.timestamp) / 1000
    const bytesDiff = Math.max(0, last.bytes - first.bytes)

    return timeDiff > 0 ? bytesDiff / timeDiff : 0
  }

  clear(): void {
    this.samples = []
  }
}

export class ProgressCalculator {
  private tasks: Map<string, TaskProgressData> = new Map()
  private readonly throttleInterval: number
  private readonly windowSize: number

  constructor(throttleInterval = 300, windowSize = 5000) {
    this.throttleInterval = throttleInterval
    this.windowSize = windowSize
  }

  update(taskId: string, uploadedBytes: number, totalBytes: number): boolean {
    const now = Date.now()
    let taskData = this.tasks.get(taskId)

    if (!taskData) {
      taskData = {
        uploadedBytes: 0,
        totalBytes,
        lastProgress: 0,
        lastUpdateTime: 0,
        speedCalculator: new SlidingWindowSpeed(this.windowSize),
      }
      this.tasks.set(taskId, taskData)
    }

    // 忽略乱序/滞后的回退字节数（例如多路 SSE 与本地进度交错时）
    const safeBytes = Math.min(totalBytes, Math.max(taskData.uploadedBytes, uploadedBytes))
    taskData.uploadedBytes = safeBytes
    taskData.totalBytes = totalBytes
    taskData.speedCalculator.addSample(safeBytes)

    // 首次更新或达到 100% 时立即放行，防止节流吞掉最终 100% 状态
    const isCompleted = totalBytes > 0 && safeBytes >= totalBytes
    const isFirstUpdate = taskData.lastUpdateTime === 0
    if (!isCompleted && !isFirstUpdate && now - taskData.lastUpdateTime < this.throttleInterval) {
      return false
    }

    taskData.lastUpdateTime = now
    return true
  }

  getDisplayData(taskId: string): DisplayData {
    const taskData = this.tasks.get(taskId)

    if (!taskData) {
      return { progress: 0, speed: 0, remainingTime: 0 }
    }

    let progress = 0
    if (taskData.totalBytes > 0) {
      progress = (taskData.uploadedBytes / taskData.totalBytes) * 100
    }

    if (progress < taskData.lastProgress) {
      progress = taskData.lastProgress
    } else {
      taskData.lastProgress = progress
    }

    progress = Math.min(100, Math.max(0, Math.round(progress)))

    const speed = taskData.speedCalculator.getSpeed()

    let remainingTime = 0
    if (speed > 0) {
      const remainingBytes = taskData.totalBytes - taskData.uploadedBytes
      remainingTime = remainingBytes / speed
    }

    return {
      progress,
      speed: Math.max(0, speed),
      remainingTime: Math.max(0, remainingTime),
    }
  }

  clear(taskId: string): void {
    const taskData = this.tasks.get(taskId)
    if (taskData) {
      taskData.speedCalculator.clear()
      this.tasks.delete(taskId)
    }
  }

  clearAll(): void {
    this.tasks.forEach((taskData) => {
      taskData.speedCalculator.clear()
    })
    this.tasks.clear()
  }

  reset(taskId: string): void {
    const taskData = this.tasks.get(taskId)
    if (taskData) {
      taskData.uploadedBytes = 0
      taskData.lastProgress = 0
      taskData.lastUpdateTime = 0
      taskData.speedCalculator.clear()
    }
  }
}

export const progressCalculator = new ProgressCalculator()
