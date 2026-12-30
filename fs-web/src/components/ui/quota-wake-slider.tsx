import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Infinity as InfinityIcon, Minus, Pencil, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PresetItem {
  label: string
  gb: string
}

const WORKSPACE_PRESETS: PresetItem[] = [
  { label: '10 GB', gb: '10' },
  { label: '50 GB', gb: '50' },
  { label: '100 GB', gb: '100' },
  { label: '500 GB', gb: '500' },
  { label: '1 TB', gb: '1024' },
  { label: '不限制', gb: '' },
]

const MEMBER_PRESETS: PresetItem[] = [
  { label: '5 GB', gb: '5' },
  { label: '20 GB', gb: '20' },
  { label: '50 GB', gb: '50' },
  { label: '100 GB', gb: '100' },
  { label: '不限制', gb: '' },
]

function buildPresets(
  preset: 'workspace' | 'member',
  maxGb?: number | null
): PresetItem[] {
  const base = preset === 'member' ? MEMBER_PRESETS : WORKSPACE_PRESETS
  if (!maxGb || maxGb <= 0) return base

  const filtered = base.filter((p) => p.gb === '' || Number(p.gb) <= maxGb)
  const hasMax = filtered.some(
    (p) => p.gb !== '' && Math.abs(Number(p.gb) - maxGb) < 0.01
  )
  if (!hasMax) {
    const formatted =
      maxGb >= 1024 && maxGb % 1024 === 0
        ? `${maxGb / 1024} TB`
        : `${Number.isInteger(maxGb) ? maxGb : Number(maxGb.toFixed(1))} GB`
    const unlimitedIdx = filtered.findIndex((p) => p.gb === '')
    const maxItem: PresetItem = {
      label: formatted,
      gb: String(Number(maxGb.toFixed(2))),
    }
    if (unlimitedIdx >= 0) {
      filtered.splice(unlimitedIdx, 0, maxItem)
    } else {
      filtered.push(maxItem)
    }
  }
  return filtered
}

function getStepFor(currentGb: number, direction: 1 | -1): number {
  if (direction === -1) {
    if (currentGb <= 10) return 1
    if (currentGb <= 100) return 10
    if (currentGb <= 500) return 50
    return 100
  }
  if (currentGb < 10) return 1
  if (currentGb < 100) return 10
  if (currentGb < 500) return 50
  return 100
}

/** 单个数字位的机械里程表滚轮（0~9 垂直平滑滚动） */
function RollingDigit({ digit }: { digit: number }) {
  return (
    <span className='relative inline-block h-[1.15em] w-[0.62em] overflow-hidden align-top'>
      <span
        className='flex flex-col transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform'
        style={{ transform: `translateY(-${digit * 10}%)` }}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <span
            key={n}
            className='flex h-[1.15em] items-center justify-center leading-none'
          >
            {n}
          </span>
        ))}
      </span>
    </span>
  )
}

/** 滚动数字展示器：每位数字独立翻滚，小数点平滑渲染 */
function RollingValue({ text }: { text: string }) {
  const chars = text.split('')
  return (
    <span className='inline-flex items-center font-mono text-3xl leading-none font-semibold tracking-tight text-foreground tabular-nums'>
      {chars.map((ch, i) => {
        if (ch >= '0' && ch <= '9') {
          return <RollingDigit key={`d-${chars.length - i}`} digit={Number(ch)} />
        }
        return (
          <span key={`c-${i}`} className='inline-block h-[1.15em] leading-[1.15em]'>
            {ch}
          </span>
        )
      })}
    </span>
  )
}

interface QuotaWakeSliderProps {
  /** GB 数值字符串，空字符串 '' 表示不限制 */
  value: string
  onChange: (nextGb: string) => void
  preset?: 'workspace' | 'member'
  maxGb?: number | null
  bars?: number
  disabled?: boolean
  className?: string
}

/**
 * 滚动里程表数字 + 弹簧滑动档位配额控制器（Apple / Vercel 风格）：
 * - 上方：− / + 智能步进 + 机械翻滚大数字（点击数字可就地输入任意 GB）
 * - 下方：带弹簧过冲滑动高亮底块的常用档位胶囊（含「不限制」）
 */
export function QuotaWakeSlider({
  value,
  onChange,
  preset = 'workspace',
  maxGb,
  disabled = false,
  className,
}: QuotaWakeSliderProps) {
  const presets = useMemo(() => buildPresets(preset, maxGb), [preset, maxGb])
  const [editing, setEditing] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const trimmed = value.trim()
  const isUnlimited = trimmed === ''
  const parsed = isUnlimited ? null : Number(trimmed)
  const validGb =
    parsed !== null && !Number.isNaN(parsed) && parsed > 0 ? parsed : null

  // 显示文本与单位（>= 1024 GB 自动以 TB 优雅呈现，如 1 TB、2 TB）
  const { displayNum, displayUnit } = useMemo(() => {
    if (validGb === null) return { displayNum: '', displayUnit: '' }
    if (validGb >= 1024 && validGb % 1024 === 0) {
      return { displayNum: String(validGb / 1024), displayUnit: 'TB' }
    }
    const clean = Number.isInteger(validGb)
      ? String(validGb)
      : String(Number(validGb.toFixed(2)))
    return { displayNum: clean, displayUnit: 'GB' }
  }, [validGb])

  // 匹配当前激活的预设档位索引
  const activePresetIdx = useMemo(() => {
    if (isUnlimited) {
      return presets.findIndex((p) => p.gb === '')
    }
    if (validGb === null) return -1
    return presets.findIndex(
      (p) => p.gb !== '' && Math.abs(Number(p.gb) - validGb) < 0.01
    )
  }, [isUnlimited, validGb, presets])

  // 弹簧滑动高亮底块测量
  const pillContainerRef = useRef<HTMLDivElement>(null)
  const pillRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [indicator, setIndicator] = useState<{
    left: number
    width: number
    visible: boolean
  }>({ left: 0, width: 0, visible: false })

  useLayoutEffect(() => {
    const updateIndicator = () => {
      if (activePresetIdx < 0) {
        setIndicator((prev) => ({ ...prev, visible: false }))
        return
      }
      const btn = pillRefs.current[activePresetIdx]
      if (!btn) {
        setIndicator((prev) => ({ ...prev, visible: false }))
        return
      }
      setIndicator({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        visible: true,
      })
    }
    updateIndicator()
    const observer = new ResizeObserver(updateIndicator)
    if (pillContainerRef.current) {
      observer.observe(pillContainerRef.current)
    }
    return () => observer.disconnect()
  }, [activePresetIdx, presets])

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [editing])

  const handleStep = (direction: 1 | -1) => {
    if (disabled) return
    const base = validGb ?? (preset === 'member' ? 20 : 50)
    const step = getStepFor(base, direction)
    let next = validGb === null ? base : base + direction * step
    next = Math.max(1, next)
    if (maxGb && maxGb > 0) {
      next = Math.min(maxGb, next)
    }
    onChange(String(Number(next.toFixed(2))))
  }

  return (
    <div
      className={cn(
        'space-y-3 rounded-xl border border-border/80 bg-muted/25 p-3.5',
        disabled && 'pointer-events-none opacity-60',
        className
      )}
    >
      {/* 上半部：− 按钮 | 机械滚动大数字（点击直改）| + 按钮 */}
      <div className='flex items-center justify-between gap-3 py-1'>
        <button
          type='button'
          disabled={disabled || (!isUnlimited && validGb !== null && validGb <= 1)}
          onClick={() => handleStep(-1)}
          aria-label='减少配额'
          className='flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-background text-muted-foreground shadow-2xs transition-all hover:border-foreground/30 hover:text-foreground active:scale-92 disabled:opacity-40'
        >
          <Minus className='size-3.5' />
        </button>

        <div className='flex min-h-[42px] flex-1 flex-col items-center justify-center'>
          {editing ? (
            <div className='flex items-baseline gap-1.5'>
              <input
                ref={inputRef}
                type='number'
                min='0'
                step='any'
                placeholder='不限制'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onBlur={() => setEditing(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') {
                    setEditing(false)
                  }
                }}
                className='w-28 rounded-lg border border-brand/60 bg-background px-2.5 py-1 text-center font-mono text-2xl font-semibold text-foreground outline-none ring-2 ring-brand/20'
              />
              <span className='text-xs font-semibold text-muted-foreground'>
                GB
              </span>
            </div>
          ) : (
            <button
              type='button'
              onClick={() => !disabled && setEditing(true)}
              title='点击直接输入自定义容量（GB）'
              className='group/num inline-flex items-baseline gap-1.5 rounded-lg px-2.5 py-1 transition-colors hover:bg-muted/70'
            >
              {isUnlimited ? (
                <span className='inline-flex items-center gap-1.5 text-2xl font-semibold tracking-tight text-foreground'>
                  <InfinityIcon className='size-6 text-brand' />
                  <span>不限制</span>
                </span>
              ) : (
                <>
                  <RollingValue text={displayNum} />
                  <span className='text-sm font-semibold text-brand-text'>
                    {displayUnit}
                  </span>
                </>
              )}
              <Pencil className='ml-0.5 size-3 text-muted-foreground/50 opacity-0 transition-opacity group-hover/num:opacity-100' />
            </button>
          )}
          <span className='mt-0.5 text-[10.5px] text-muted-foreground'>
            {editing
              ? '输入 GB 数值，留空回车表示不限制'
              : activePresetIdx === -1 && !isUnlimited
                ? '自定义容量 · 点击数字可修改'
                : '点击数字可直接输入自定义容量'}
          </span>
        </div>

        <button
          type='button'
          disabled={
            disabled ||
            (maxGb !== null &&
              maxGb !== undefined &&
              maxGb > 0 &&
              validGb !== null &&
              validGb >= maxGb)
          }
          onClick={() => handleStep(1)}
          aria-label='增加配额'
          className='flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-background text-muted-foreground shadow-2xs transition-all hover:border-foreground/30 hover:text-foreground active:scale-92 disabled:opacity-40'
        >
          <Plus className='size-3.5' />
        </button>
      </div>

      {/* 下半部：带弹簧滑动高亮底块的预设档位胶囊 */}
      <div
        ref={pillContainerRef}
        className='relative flex items-center gap-0.5 rounded-lg border border-border/60 bg-muted/70 p-1'
      >
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute top-1 bottom-1 rounded-md bg-card shadow-xs ring-1 ring-border/60 transition-all duration-300 ease-[cubic-bezier(0.34,1.35,0.64,1)]',
            indicator.visible ? 'opacity-100' : 'opacity-0'
          )}
          style={{
            transform: `translateX(${indicator.left - 4}px)`,
            width: `${indicator.width}px`,
          }}
        />
        {presets.map((p, idx) => {
          const active = idx === activePresetIdx
          return (
            <button
              key={p.label}
              ref={(el) => {
                pillRefs.current[idx] = el
              }}
              type='button'
              disabled={disabled}
              onClick={() => onChange(p.gb)}
              className={cn(
                'relative z-10 flex-1 whitespace-nowrap rounded-md px-1.5 py-1.5 text-center font-mono text-[11.5px] font-medium transition-colors duration-200',
                active
                  ? 'text-brand font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {p.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
