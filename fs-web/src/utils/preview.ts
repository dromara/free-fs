import type { FileItem } from '@/types/file'
import { usePreviewStore } from '@/components/file-preview/store'

/**
 * 打开统一前端文件预览弹窗（所有入口统一收口，不再跳转后端新标签页）
 */
export function openFilePreview(
  file: FileItem,
  navigationFiles: FileItem[] = []
) {
  usePreviewStore.getState().openPreview(file, navigationFiles)
}

/**
 * 兼容旧调用签名，内部直接打开统一前端预览弹窗
 */
export async function openFilePreviewWithToken(
  file: FileItem,
  _previewBaseUrl?: string,
  navigationFiles: FileItem[] = []
) {
  openFilePreview(file, navigationFiles)
}
