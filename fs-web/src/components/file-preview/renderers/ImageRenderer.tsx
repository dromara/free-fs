import { useState, useRef } from 'react'
import { ZoomIn, ZoomOut, RotateCw, RotateCcw, Maximize2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { buildPreviewStreamUrl } from '../api'

interface ImageRendererProps {
  streamUrl: string
  fileName: string
}

export default function ImageRenderer({
  streamUrl,
  fileName,
}: ImageRendererProps) {
  const [scale, setScale] = useState(1)
  const [rotate, setRotate] = useState(0)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragStart = useRef({ x: 0, y: 0 })

  const src = buildPreviewStreamUrl(streamUrl)

  const zoomIn = () => setScale((s) => Math.min(5, +(s + 0.25).toFixed(2)))
  const zoomOut = () => setScale((s) => Math.max(0.25, +(s - 0.25).toFixed(2)))
  const reset = () => {
    setScale(1)
    setRotate(0)
    setOffset({ x: 0, y: 0 })
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.15 : -0.15
    setScale((s) => Math.min(5, Math.max(0.25, +(s + delta).toFixed(2))))
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    setDragging(true)
    dragStart.current = { x: e.clientX - offset.x, y: e.clientY - offset.y }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return
    setOffset({
      x: e.clientX - dragStart.current.x,
      y: e.clientY - dragStart.current.y,
    })
  }

  const handleMouseUp = () => setDragging(false)

  return (
    <div
      className='relative flex h-full w-full items-center justify-center overflow-hidden select-none'
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      style={{ cursor: dragging ? 'grabbing' : 'grab' }}
    >
      <img
        src={src}
        alt={fileName}
        draggable={false}
        className='max-h-[82vh] max-w-[88vw] object-contain transition-transform duration-150 ease-out'
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale}) rotate(${rotate}deg)`,
        }}
      />

      {/* 底部悬浮工具栏 */}
      <div
        className='bg-card/85 border-border/70 absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border px-3 py-1.5 shadow-lg backdrop-blur-md'
        onMouseDown={(e) => e.stopPropagation()}
      >
        <Button variant='ghost' size='icon' className='h-8 w-8 rounded-full' onClick={zoomOut} title='缩小'>
          <ZoomOut className='h-4 w-4' />
        </Button>
        <span className='text-muted-foreground min-w-[3.2rem] text-center text-xs font-medium tabular-nums'>
          {Math.round(scale * 100)}%
        </span>
        <Button variant='ghost' size='icon' className='h-8 w-8 rounded-full' onClick={zoomIn} title='放大'>
          <ZoomIn className='h-4 w-4' />
        </Button>
        <div className='bg-border mx-1 h-4 w-px' />
        <Button
          variant='ghost'
          size='icon'
          className='h-8 w-8 rounded-full'
          onClick={() => setRotate((r) => r - 90)}
          title='逆时针旋转'
        >
          <RotateCcw className='h-4 w-4' />
        </Button>
        <Button
          variant='ghost'
          size='icon'
          className='h-8 w-8 rounded-full'
          onClick={() => setRotate((r) => r + 90)}
          title='顺时针旋转'
        >
          <RotateCw className='h-4 w-4' />
        </Button>
        <Button variant='ghost' size='icon' className='h-8 w-8 rounded-full' onClick={reset} title='重置视图'>
          <Maximize2 className='h-4 w-4' />
        </Button>
      </div>
    </div>
  )
}
