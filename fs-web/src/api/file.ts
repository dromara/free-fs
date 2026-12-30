import type { AxiosProgressEvent } from 'axios'
import type {
  FileListParams,
  FileItem,
  FileRecycleItem,
  RecyclePageQuery,
} from '@/types/file'
import type { PageRecord } from '@/types/page'
import { request } from './request'

/**
 * 查询文件列表（分页）
 */
export function getFileList(params: FileListParams) {
  return request.get<PageRecord<FileItem>>('/apis/file/list', { params })
}

/**
 * 获取文件详情
 */
export function getFileDetail(fileId: string) {
  return request.get<FileItem>(`/apis/file/${fileId}`)
}

/**
 * 查询目录列表
 */
export function getFolders(parentId?: string | null) {
  return request.get<FileItem[]>('/apis/file/dirs', {
    params: parentId ? { parentId } : {},
  })
}

/**
 * 获取文件夹路径（面包屑导航）
 */
export function getFolderPath(folderId: string) {
  return request.get<FileItem[]>(`/apis/file/directory/${folderId}/path`)
}

/**
 * 上传文件
 */
export function uploadFile(
  file: File,
  parentId?: string,
  onProgress?: (progressEvent: AxiosProgressEvent) => void
) {
  const formData = new FormData()
  formData.append('file', file)
  if (parentId) {
    formData.append('parentId', parentId)
  }
  return request.post('/apis/file/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress: onProgress,
  })
}

/**
 * 创建文件夹
 */
export function createFolder(data: { folderName: string; parentId?: string }) {
  return request.post<FileItem>('/apis/file/directory', data, { timeout: 0 })
}

/**
 * 删除文件（移到回收站）
 */
export function deleteFiles(fileIds: string[]) {
  return request.delete('/apis/file', { data: fileIds })
}

/**
 * 重命名文件
 */
export function renameFile(fileId: string, displayName: string) {
  return request.put(`/apis/file/${fileId}/rename`, { displayName })
}

/**
 * 移动文件
 */
export function moveFiles(dirId: string, fileIds: string[]) {
  return request.put('/apis/file/moves', { dirId, fileIds })
}

/**
 * 复制文件或文件夹到指定目录。dirId 为空时复制到工作空间根目录。
 */
export function copyFiles(data: { dirId?: string; fileIds: string[] }) {
  return request.post<void>('/apis/file/copies', data)
}

/**
 * 分页获取回收站文件列表
 */
export function getRecyclePage(params?: RecyclePageQuery) {
  return request.get<PageRecord<FileRecycleItem>>('/apis/file/recycle/pages', {
    params,
  })
}

/**
 * 还原文件
 */
export function restoreFiles(fileIds: string[]) {
  return request.put('/apis/file/recycles', fileIds)
}

/**
 * 彻底删除文件
 */
export async function permanentDeleteFiles(fileIds: string[]) {
  const res = await request.delete('/apis/file/recycles', { data: fileIds })
  window.dispatchEvent(new Event('fs:quota-refresh'))
  return res
}

/**
 * 清空回收站
 */
export async function clearRecycle() {
  const res = await request.delete('/apis/file/recycles/clear')
  window.dispatchEvent(new Event('fs:quota-refresh'))
  return res
}

/**
 * 收藏文件
 */
export function favoriteFile(fileIds: string[]) {
  return request.post('/apis/file/favorites', fileIds)
}

/**
 * 取消收藏文件
 */
export function unfavoriteFile(fileIds: string[]) {
  return request.delete('/apis/file/favorites', { data: fileIds })
}

/**
 * 获取文件访问URL
 */
export function getFilePreviewUrl(fileId: string, expireSeconds = 180) {
  return request.get(`/apis/file/url/${fileId}`, { params: { expireSeconds } })
}

/**
 * 获取文件预览令牌
 */
export function getPreviewToken(fileId: string) {
  return request.post<string>(`/preview/token/${fileId}`)
}
