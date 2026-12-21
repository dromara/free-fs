import { request } from '@/api/request'
import { getCurrentWorkspaceId } from '@/store/workspace'
import type { ArchiveTreeNode, PreviewMeta } from './types'

export function getPreviewMeta(fileId: string) {
  return request.get<PreviewMeta>(`/apis/preview/${fileId}/meta`)
}

export function getArchiveTree(fileId: string) {
  return request.get<ArchiveTreeNode[]>(`/apis/preview/${fileId}/archive/tree`)
}

export function extractArchiveEntry(fileId: string, innerPath: string) {
  return request.post<PreviewMeta>(
    `/apis/preview/${fileId}/archive/extract`,
    null,
    { params: { innerPath } }
  )
}

/**
 * 为 <img>/<video>/<audio> 等浏览器原生标签构建携带工作空间上下文的同源流 URL
 * （鉴权凭据由 HttpOnly Cookie 自动携带）
 */
export function buildPreviewStreamUrl(streamUrl: string): string {
  const workspaceId = getCurrentWorkspaceId()
  if (!workspaceId) return streamUrl
  const sep = streamUrl.includes('?') ? '&' : '?'
  return `${streamUrl}${sep}X-Workspace-Id=${encodeURIComponent(workspaceId)}`
}

export async function fetchPreviewBlob(
  streamUrl: string,
  signal?: AbortSignal
): Promise<Blob> {
  const workspaceId = getCurrentWorkspaceId()
  const headers: Record<string, string> = {}
  if (workspaceId) {
    headers['X-Workspace-Id'] = workspaceId
  }
  const res = await fetch(buildPreviewStreamUrl(streamUrl), {
    credentials: 'include',
    headers,
    signal,
  })
  if (!res.ok) {
    throw new Error(`加载预览流失败 (${res.status})`)
  }
  return res.blob()
}

export async function fetchPreviewText(
  streamUrl: string,
  signal?: AbortSignal
): Promise<string> {
  const blob = await fetchPreviewBlob(streamUrl, signal)
  return blob.text()
}

export async function fetchPreviewArrayBuffer(
  streamUrl: string,
  signal?: AbortSignal
): Promise<ArrayBuffer> {
  const blob = await fetchPreviewBlob(streamUrl, signal)
  return blob.arrayBuffer()
}
