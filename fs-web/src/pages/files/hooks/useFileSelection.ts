import {
  useCallback,
  useEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import type { FileItem } from '@/types/file'

/**
 * 文件列表点击选择逻辑（普通 / Ctrl / Shift / Ctrl+Shift），供网格与列表视图共用。
 * 对齐资源管理器惯例：
 * - 普通点击：重置为单选，并把该项记为锚点
 * - Ctrl/Cmd + 点击：切换当前项状态，并把该项记为锚点
 * - Shift + 点击：选中"锚点 → 当前项"的连续区间（含两端），替换现有选择
 * - Ctrl/Cmd + Shift + 点击：区间并入现有选择
 * 锚点按文件 id 记录、Shift 点击时按当前列表实时计算区间，
 * 因此翻页、刷新、排序变化后区间依然正确；锚点不在当前列表时退化为单选。
 * 选中集被清空（点击空白、ESC 等）时锚点一并清除，下次 Shift 点击从头开始。
 */
export function useFileSelection(
  selectedKeys: string[],
  fileList: FileItem[],
  onSelectionChange: (keys: string[]) => void
) {
  const anchorIdRef = useRef<string | null>(null)

  // 选中集被清空（点击空白、ESC、目录切换等）时同步清除锚点，
  // 避免视觉上已无选中时 Shift+点击仍恢复出旧区间的违和行为
  useEffect(() => {
    if (selectedKeys.length === 0) {
      anchorIdRef.current = null
    }
  }, [selectedKeys])

  const handleSelectClick = useCallback(
    (file: FileItem, event: ReactMouseEvent) => {
      const isToggle = event.ctrlKey || event.metaKey
      const isRange = event.shiftKey
      const anchorId = anchorIdRef.current

      // Shift 范围选择：从锚点到当前项的连续区间（含两端）
      if (isRange && anchorId) {
        const fromIndex = fileList.findIndex((f) => f.id === anchorId)
        const toIndex = fileList.findIndex((f) => f.id === file.id)
        if (fromIndex > -1 && toIndex > -1) {
          const [start, end] =
            fromIndex <= toIndex ? [fromIndex, toIndex] : [toIndex, fromIndex]
          const rangeIds = fileList.slice(start, end + 1).map((f) => f.id)

          if (isToggle) {
            // Ctrl+Shift：区间并入现有选择（去重）
            const merged = new Set(selectedKeys)
            rangeIds.forEach((id) => merged.add(id))
            onSelectionChange([...merged])
          } else {
            // Shift：区间替换现有选择
            onSelectionChange(rangeIds)
          }
          return
        }
        // 锚点不在当前列表：退化为单选并在下方建立新锚点
      }

      if (isToggle) {
        // Ctrl/Cmd + Click：切换当前项状态
        const nextKeys = selectedKeys.includes(file.id)
          ? selectedKeys.filter((id) => id !== file.id)
          : [...selectedKeys, file.id]
        onSelectionChange(nextKeys)
        anchorIdRef.current = file.id
        return
      }

      // 普通左键点击：仅选中当前项
      onSelectionChange([file.id])
      anchorIdRef.current = file.id
    },
    [selectedKeys, fileList, onSelectionChange]
  )

  return { handleSelectClick }
}
