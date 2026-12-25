import { useCallback, useEffect, useRef, useState } from 'react'

export interface MarqueeRect {
  left: number
  top: number
  width: number
  height: number
}

interface UseMarqueeSelectionOptions {
  containerRef: React.RefObject<HTMLDivElement | null>
  enabled: boolean
  selectedKeys: string[]
  onSelectionChange: (keys: string[]) => void
}

const DRAG_THRESHOLD_PX = 5
const AUTO_SCROLL_EDGE_PX = 40
const AUTO_SCROLL_MAX_SPEED = 14

function setsEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  const setA = new Set(a)
  for (const item of b) {
    if (!setA.has(item)) return false
  }
  return true
}

export function useMarqueeSelection({
  containerRef,
  enabled,
  selectedKeys,
  onSelectionChange,
}: UseMarqueeSelectionOptions) {
  const [marqueeRect, setMarqueeRect] = useState<MarqueeRect | null>(null)

  const selectedKeysRef = useRef(selectedKeys)
  selectedKeysRef.current = selectedKeys

  const onSelectionChangeRef = useRef(onSelectionChange)
  onSelectionChangeRef.current = onSelectionChange

  const suppressNextClickRef = useRef(false)

  const dragRef = useRef<{
    active: boolean
    started: boolean
    additive: boolean
    baseKeys: string[]
    startContentX: number
    startContentY: number
    startClientX: number
    startClientY: number
    lastClientX: number
    lastClientY: number
    rafId: number | null
  }>({
    active: false,
    started: false,
    additive: false,
    baseKeys: [],
    startContentX: 0,
    startContentY: 0,
    startClientX: 0,
    startClientY: 0,
    lastClientX: 0,
    lastClientY: 0,
    rafId: null,
  })

  const computeAndUpdate = useCallback(() => {
    const container = containerRef.current
    const state = dragRef.current
    if (!container || !state.active || !state.started) return

    const rect = container.getBoundingClientRect()

    // 当前鼠标点转换为内容区坐标，并限制在可视容器范围内绘制选框
    const currentContentX =
      state.lastClientX - rect.left + container.scrollLeft
    const currentContentY =
      state.lastClientY - rect.top + container.scrollTop

    const contentLeft = Math.min(state.startContentX, currentContentX)
    const contentTop = Math.min(state.startContentY, currentContentY)
    const contentRight = Math.max(state.startContentX, currentContentX)
    const contentBottom = Math.max(state.startContentY, currentContentY)

    // 转换回视口坐标并裁剪到滚动容器可见区域，用于渲染 fixed 选框
    const rawViewportLeft = rect.left + contentLeft - container.scrollLeft
    const rawViewportTop = rect.top + contentTop - container.scrollTop
    const rawViewportRight = rect.left + contentRight - container.scrollLeft
    const rawViewportBottom = rect.top + contentBottom - container.scrollTop

    const clampedLeft = Math.max(rect.left, rawViewportLeft)
    const clampedTop = Math.max(rect.top, rawViewportTop)
    const clampedRight = Math.min(rect.right, rawViewportRight)
    const clampedBottom = Math.min(rect.bottom, rawViewportBottom)

    setMarqueeRect({
      left: clampedLeft,
      top: clampedTop,
      width: Math.max(0, clampedRight - clampedLeft),
      height: Math.max(0, clampedBottom - clampedTop),
    })

    // 命中检测：与内容区逻辑矩形相交的所有 [data-file-id] 节点
    const hitIds: string[] = []
    const itemElements = container.querySelectorAll<HTMLElement>('[data-file-id]')
    itemElements.forEach((el) => {
      const id = el.dataset.fileId
      if (!id) return
      const elRect = el.getBoundingClientRect()
      if (elRect.width === 0 || elRect.height === 0) return

      const elContentLeft = elRect.left - rect.left + container.scrollLeft
      const elContentTop = elRect.top - rect.top + container.scrollTop
      const elContentRight = elContentLeft + elRect.width
      const elContentBottom = elContentTop + elRect.height

      const intersects =
        elContentLeft < contentRight &&
        elContentRight > contentLeft &&
        elContentTop < contentBottom &&
        elContentBottom > contentTop

      if (intersects) {
        hitIds.push(id)
      }
    })

    const nextKeys = state.additive
      ? Array.from(new Set([...state.baseKeys, ...hitIds]))
      : hitIds

    if (!setsEqual(selectedKeysRef.current, nextKeys)) {
      onSelectionChangeRef.current(nextKeys)
    }
  }, [containerRef])

  useEffect(() => {
    const stepAutoScroll = () => {
      const container = containerRef.current
      const state = dragRef.current
      if (!container || !state.active || !state.started) {
        state.rafId = null
        return
      }

      const rect = container.getBoundingClientRect()
      let deltaY = 0
      if (state.lastClientY < rect.top + AUTO_SCROLL_EDGE_PX) {
        const ratio = Math.min(
          1,
          (rect.top + AUTO_SCROLL_EDGE_PX - state.lastClientY) /
            AUTO_SCROLL_EDGE_PX
        )
        deltaY = -Math.ceil(ratio * AUTO_SCROLL_MAX_SPEED)
      } else if (state.lastClientY > rect.bottom - AUTO_SCROLL_EDGE_PX) {
        const ratio = Math.min(
          1,
          (state.lastClientY - (rect.bottom - AUTO_SCROLL_EDGE_PX)) /
            AUTO_SCROLL_EDGE_PX
        )
        deltaY = Math.ceil(ratio * AUTO_SCROLL_MAX_SPEED)
      }

      if (deltaY !== 0) {
        const prevScrollTop = container.scrollTop
        container.scrollTop += deltaY
        if (container.scrollTop !== prevScrollTop) {
          computeAndUpdate()
        }
      }

      state.rafId = window.requestAnimationFrame(stepAutoScroll)
    }

    const handleMouseMove = (e: MouseEvent) => {
      const state = dragRef.current
      if (!state.active) return

      state.lastClientX = e.clientX
      state.lastClientY = e.clientY

      if (!state.started) {
        const dx = e.clientX - state.startClientX
        const dy = e.clientY - state.startClientY
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
        state.started = true
        suppressNextClickRef.current = true
        document.body.style.userSelect = 'none'
        if (state.rafId === null) {
          state.rafId = window.requestAnimationFrame(stepAutoScroll)
        }
      }

      computeAndUpdate()
    }

    const finishDrag = () => {
      const state = dragRef.current
      if (!state.active) return

      const wasStarted = state.started
      state.active = false
      state.started = false
      if (state.rafId !== null) {
        window.cancelAnimationFrame(state.rafId)
        state.rafId = null
      }
      if (wasStarted) {
        document.body.style.userSelect = ''
        setMarqueeRect(null)
        // 阻止紧随 mouseup 的 click 事件把刚框选的结果清空
        window.setTimeout(() => {
          suppressNextClickRef.current = false
        }, 50)
      }
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', finishDrag)
    window.addEventListener('blur', finishDrag)

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', finishDrag)
      window.removeEventListener('blur', finishDrag)
      if (dragRef.current.rafId !== null) {
        window.cancelAnimationFrame(dragRef.current.rafId)
        dragRef.current.rafId = null
      }
      document.body.style.userSelect = ''
    }
  }, [computeAndUpdate, containerRef])

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!enabled || e.button !== 0) return

      const container = containerRef.current
      if (!container) return

      const target = e.target as HTMLElement
      // 点在文件项、表头、按钮、复选框或输入框上时，交由原有点击/拖拽逻辑处理
      if (
        target.closest('[data-file-id]') ||
        target.closest('thead') ||
        target.closest('button') ||
        target.closest('input') ||
        target.closest('[role="checkbox"]') ||
        target.closest('[role="menuitem"]')
      ) {
        return
      }

      // 避开原生滚动条轨道区域
      const rect = container.getBoundingClientRect()
      const clickedVerticalScrollbar =
        e.clientX > rect.left + container.clientWidth
      const clickedHorizontalScrollbar =
        e.clientY > rect.top + container.clientHeight
      if (clickedVerticalScrollbar || clickedHorizontalScrollbar) {
        return
      }

      const state = dragRef.current
      state.active = true
      state.started = false
      state.additive = e.ctrlKey || e.metaKey || e.shiftKey
      state.baseKeys = [...selectedKeysRef.current]
      state.startClientX = e.clientX
      state.startClientY = e.clientY
      state.lastClientX = e.clientX
      state.lastClientY = e.clientY
      state.startContentX = e.clientX - rect.left + container.scrollLeft
      state.startContentY = e.clientY - rect.top + container.scrollTop
    },
    [containerRef, enabled]
  )

  const shouldSuppressClick = useCallback(() => suppressNextClickRef.current, [])

  return {
    marqueeRect,
    handleMouseDown,
    shouldSuppressClick,
  }
}
