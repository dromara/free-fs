import type { FileItem } from '@/types/file'
import { create } from 'zustand'

interface PreviewState {
  isOpen: boolean
  currentFile: FileItem | null
  navigationFiles: FileItem[]
  openPreview: (file: FileItem, navigationFiles?: FileItem[]) => void
  closePreview: () => void
  goToIndex: (index: number) => void
  goPrev: () => void
  goNext: () => void
}

export const usePreviewStore = create<PreviewState>((set, get) => ({
  isOpen: false,
  currentFile: null,
  navigationFiles: [],

  openPreview: (file, navigationFiles = []) => {
    const previewableList = navigationFiles.filter((f) => !f.isDir)
    set({
      isOpen: true,
      currentFile: file,
      navigationFiles:
        previewableList.length > 0 ? previewableList : [file],
    })
  },

  closePreview: () => {
    set({
      isOpen: false,
      currentFile: null,
      navigationFiles: [],
    })
  },

  goToIndex: (index) => {
    const { navigationFiles } = get()
    if (index >= 0 && index < navigationFiles.length) {
      set({ currentFile: navigationFiles[index] })
    }
  },

  goPrev: () => {
    const { currentFile, navigationFiles } = get()
    if (!currentFile || navigationFiles.length <= 1) return
    const idx = navigationFiles.findIndex((f) => f.id === currentFile.id)
    if (idx > 0) {
      set({ currentFile: navigationFiles[idx - 1] })
    }
  },

  goNext: () => {
    const { currentFile, navigationFiles } = get()
    if (!currentFile || navigationFiles.length <= 1) return
    const idx = navigationFiles.findIndex((f) => f.id === currentFile.id)
    if (idx >= 0 && idx < navigationFiles.length - 1) {
      set({ currentFile: navigationFiles[idx + 1] })
    }
  },
}))
