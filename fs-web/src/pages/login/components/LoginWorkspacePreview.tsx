import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { Logo } from '@/components/logo'
import { useTheme, type ColorTheme } from '@/components/theme-provider'

interface VaultVisualTheme {
  bgDark: string
  bgLight: string
  beamPrimaryDark: string
  beamSecondaryDark: string
  beamPrimaryLight: string
  beamSecondaryLight: string
  haloInnerDark: string
  haloMidDark: string
  haloInnerLight: string
  haloMidLight: string
  rippleRgbDark: string
  rippleRgbLight: string
  spotlightDark: string
  spotlightLight: string
  accentTextDark: string
  accentTextLight: string
  coreBg: string
  coreLogoColor: string
  coreGlyphColor: string
}

const VAULT_THEMES: Record<ColorTheme, VaultVisualTheme> = {
  amethyst: {
    bgDark: '#090910',
    bgLight: '#F4F3FB',
    beamPrimaryDark: '#c4b5fd',
    beamSecondaryDark: '#7c6cf6',
    beamPrimaryLight: '#6a57f5',
    beamSecondaryLight: '#a78bfa',
    haloInnerDark: 'rgba(106, 87, 245, 0.24)',
    haloMidDark: 'rgba(167, 139, 250, 0.08)',
    haloInnerLight: 'rgba(106, 87, 245, 0.10)',
    haloMidLight: 'rgba(167, 139, 250, 0.04)',
    rippleRgbDark: '167, 139, 250',
    rippleRgbLight: '106, 87, 245',
    spotlightDark: 'rgba(124, 108, 246, 0.12)',
    spotlightLight: 'rgba(106, 87, 245, 0.07)',
    accentTextDark: '#a78bfa',
    accentTextLight: '#6a57f5',
    coreBg: 'linear-gradient(135deg, #8b7cf8 0%, #6a57f5 58%, #4c3bc4 100%)',
    coreLogoColor: '#ffffff',
    coreGlyphColor: '#5844e0',
  },
  teal: {
    bgDark: '#060c0d',
    bgLight: '#F2F7F6',
    beamPrimaryDark: '#5eead4',
    beamSecondaryDark: '#14b8a6',
    beamPrimaryLight: '#0f766e',
    beamSecondaryLight: '#2dd4bf',
    haloInnerDark: 'rgba(20, 184, 166, 0.22)',
    haloMidDark: 'rgba(94, 234, 212, 0.07)',
    haloInnerLight: 'rgba(15, 118, 110, 0.09)',
    haloMidLight: 'rgba(45, 212, 191, 0.04)',
    rippleRgbDark: '94, 234, 212',
    rippleRgbLight: '15, 118, 110',
    spotlightDark: 'rgba(45, 212, 191, 0.11)',
    spotlightLight: 'rgba(15, 118, 110, 0.06)',
    accentTextDark: '#5eead4',
    accentTextLight: '#0f766e',
    coreBg: 'linear-gradient(135deg, #2dd4bf 0%, #0f766e 60%, #115e59 100%)',
    coreLogoColor: '#ffffff',
    coreGlyphColor: '#0f766e',
  },
  indigo: {
    bgDark: '#070a12',
    bgLight: '#F2F5FA',
    beamPrimaryDark: '#93b4f5',
    beamSecondaryDark: '#4b74cc',
    beamPrimaryLight: '#24478f',
    beamSecondaryLight: '#6e96e8',
    haloInnerDark: 'rgba(75, 116, 204, 0.24)',
    haloMidDark: 'rgba(147, 180, 245, 0.08)',
    haloInnerLight: 'rgba(36, 71, 143, 0.09)',
    haloMidLight: 'rgba(110, 150, 232, 0.04)',
    rippleRgbDark: '147, 180, 245',
    rippleRgbLight: '36, 71, 143',
    spotlightDark: 'rgba(110, 150, 232, 0.11)',
    spotlightLight: 'rgba(36, 71, 143, 0.06)',
    accentTextDark: '#93b4f5',
    accentTextLight: '#24478f',
    coreBg: 'linear-gradient(135deg, #6e96e8 0%, #24478f 60%, #173066 100%)',
    coreLogoColor: '#ffffff',
    coreGlyphColor: '#24478f',
  },
  terracotta: {
    bgDark: '#0e0b0a',
    bgLight: '#F8F4F1',
    beamPrimaryDark: '#f49b6b',
    beamSecondaryDark: '#d96b38',
    beamPrimaryLight: '#c2410c',
    beamSecondaryLight: '#ea7c44',
    haloInnerDark: 'rgba(217, 107, 56, 0.22)',
    haloMidDark: 'rgba(244, 155, 107, 0.07)',
    haloInnerLight: 'rgba(194, 65, 12, 0.09)',
    haloMidLight: 'rgba(234, 124, 68, 0.04)',
    rippleRgbDark: '244, 155, 107',
    rippleRgbLight: '194, 65, 12',
    spotlightDark: 'rgba(234, 124, 68, 0.11)',
    spotlightLight: 'rgba(194, 65, 12, 0.06)',
    accentTextDark: '#f49b6b',
    accentTextLight: '#c2410c',
    coreBg: 'linear-gradient(135deg, #ea7c44 0%, #c2410c 60%, #9a3412 100%)',
    coreLogoColor: '#ffffff',
    coreGlyphColor: '#c2410c',
  },
  pine: {
    bgDark: '#060c08',
    bgLight: '#F2F7F4',
    beamPrimaryDark: '#86efac',
    beamSecondaryDark: '#22c55e',
    beamPrimaryLight: '#166534',
    beamSecondaryLight: '#4ade80',
    haloInnerDark: 'rgba(34, 197, 94, 0.20)',
    haloMidDark: 'rgba(134, 239, 172, 0.07)',
    haloInnerLight: 'rgba(22, 101, 52, 0.09)',
    haloMidLight: 'rgba(74, 222, 128, 0.04)',
    rippleRgbDark: '134, 239, 172',
    rippleRgbLight: '22, 101, 52',
    spotlightDark: 'rgba(74, 222, 128, 0.10)',
    spotlightLight: 'rgba(22, 101, 52, 0.06)',
    accentTextDark: '#86efac',
    accentTextLight: '#166534',
    coreBg: 'linear-gradient(135deg, #4ade80 0%, #166534 60%, #14532d 100%)',
    coreLogoColor: '#ffffff',
    coreGlyphColor: '#166534',
  },
  obsidian: {
    bgDark: '#070709',
    bgLight: '#F4F4F6',
    beamPrimaryDark: '#fafafa',
    beamSecondaryDark: '#a1a1aa',
    beamPrimaryLight: '#27272a',
    beamSecondaryLight: '#71717a',
    haloInnerDark: 'rgba(255, 255, 255, 0.12)',
    haloMidDark: 'rgba(161, 161, 170, 0.05)',
    haloInnerLight: 'rgba(24, 24, 27, 0.06)',
    haloMidLight: 'rgba(113, 113, 122, 0.03)',
    rippleRgbDark: '228, 228, 231',
    rippleRgbLight: '39, 39, 42',
    spotlightDark: 'rgba(255, 255, 255, 0.07)',
    spotlightLight: 'rgba(24, 24, 27, 0.04)',
    accentTextDark: '#d4d4d8',
    accentTextLight: '#18181b',
    coreBg: 'linear-gradient(135deg, #27272a 0%, #18181b 60%, #09090b 100%)',
    coreLogoColor: '#ffffff',
    coreGlyphColor: '#18181b',
  },
}

interface PulsePacket {
  angle: number
  progress: number
  speed: number
  radius: number
  hue: string
}

interface Ripple {
  radius: number
  maxRadius: number
  alpha: number
}

function useIsDarkMode(): boolean {
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : false
  )

  useEffect(() => {
    const root = document.documentElement
    const update = () => setIsDark(root.classList.contains('dark'))
    update()

    const observer = new MutationObserver(update)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  return isDark
}

function OpticalVaultCanvas({
  visual,
  isDark,
}: {
  visual: VaultVisualTheme
  isDark: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches

    let rafId = 0
    let width = 0
    let height = 0
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      width = rect.width
      height = rect.height
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    const beamPrimary = isDark ? visual.beamPrimaryDark : visual.beamPrimaryLight
    const beamSecondary = isDark
      ? visual.beamSecondaryDark
      : visual.beamSecondaryLight
    const haloInner = isDark ? visual.haloInnerDark : visual.haloInnerLight
    const haloMid = isDark ? visual.haloMidDark : visual.haloMidLight
    const rippleRgb = isDark ? visual.rippleRgbDark : visual.rippleRgbLight

    const tracks = [0.25, 0.78, 1.35, 2.05, 2.65, 3.45, 4.25, 5.25]
    const packets: PulsePacket[] = tracks.map((angle, i) => ({
      angle,
      progress: (i * 0.17) % 1,
      speed: 0.0045 + (i % 3) * 0.0016,
      radius: 260 + (i % 2) * 70,
      hue: i % 2 === 0 ? beamPrimary : beamSecondary,
    }))

    const ripples: Ripple[] = []

    const stars = Array.from({ length: 36 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41 + 19) % 100) / 100,
      r: 0.7 + (i % 3) * 0.4,
      phase: i * 0.6,
    }))

    let tick = 0

    const draw = () => {
      tick += 0.016
      ctx.clearRect(0, 0, width, height)

      const cx = width * 0.5
      const cy = height * 0.52

      // 1. 中心主题光学柔晕
      const halo = ctx.createRadialGradient(
        cx,
        cy,
        10,
        cx,
        cy,
        Math.max(width, height) * 0.55
      )
      halo.addColorStop(0, haloInner)
      halo.addColorStop(0.4, haloMid)
      halo.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = halo
      ctx.fillRect(0, 0, width, height)

      // 2. 精密微尘星点
      for (const s of stars) {
        const twinkle = isDark
          ? 0.18 + 0.22 * Math.sin(tick * 1.4 + s.phase)
          : 0.08 + 0.1 * Math.sin(tick * 1.2 + s.phase)
        ctx.fillStyle = isDark
          ? `rgba(228, 228, 231, ${twinkle})`
          : `rgba(${rippleRgb}, ${twinkle})`
        ctx.beginPath()
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // 3. 等轴测压缩同心轨道环
      const rings = [110, 175, 245, 320]
      rings.forEach((r, idx) => {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(1, 0.52)
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, Math.PI * 2)
        ctx.strokeStyle = isDark
          ? idx === 1
            ? 'rgba(255, 255, 255, 0.18)'
            : 'rgba(255, 255, 255, 0.06)'
          : idx === 1
            ? `rgba(${rippleRgb}, 0.18)`
            : 'rgba(15, 23, 42, 0.06)'
        ctx.lineWidth = 1
        if (idx % 2 === 0) ctx.setLineDash([3, 7])
        ctx.stroke()
        ctx.restore()
      })

      // 4. 中心扩散波纹
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i]
        rp.radius += 1.6
        rp.alpha *= 0.965
        if (rp.alpha < 0.015 || rp.radius > rp.maxRadius) {
          ripples.splice(i, 1)
          continue
        }
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(1, 0.52)
        ctx.beginPath()
        ctx.arc(0, 0, rp.radius, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(${rippleRgb}, ${rp.alpha * (isDark ? 0.85 : 0.45)})`
        ctx.lineWidth = 1.3
        ctx.stroke()
        ctx.restore()
      }

      // 5. 数据流光束沿轨道射向核心
      for (const p of packets) {
        if (!reducedMotion) {
          p.progress += p.speed
          if (p.progress >= 1) {
            p.progress = 0
            ripples.push({ radius: 34, maxRadius: 210, alpha: 0.46 })
          }
        }

        const startX = cx + Math.cos(p.angle) * p.radius
        const startY = cy + Math.sin(p.angle) * p.radius * 0.52

        ctx.beginPath()
        ctx.moveTo(startX, startY)
        ctx.lineTo(cx, cy)
        ctx.strokeStyle = isDark
          ? 'rgba(148, 163, 184, 0.09)'
          : 'rgba(15, 23, 42, 0.05)'
        ctx.lineWidth = 1
        ctx.stroke()

        const headT = p.progress
        const tailT = Math.max(0, p.progress - 0.22)
        const hx = startX + (cx - startX) * headT
        const hy = startY + (cy - startY) * headT
        const tx = startX + (cx - startX) * tailT
        const ty = startY + (cy - startY) * tailT

        const grad = ctx.createLinearGradient(tx, ty, hx, hy)
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)')
        grad.addColorStop(0.7, p.hue)
        grad.addColorStop(1, isDark ? '#ffffff' : p.hue)

        ctx.beginPath()
        ctx.moveTo(tx, ty)
        ctx.lineTo(hx, hy)
        ctx.strokeStyle = grad
        ctx.lineWidth = isDark ? 2.2 : 1.8
        ctx.lineCap = 'round'
        ctx.stroke()

        ctx.beginPath()
        ctx.arc(hx, hy, isDark ? 2.2 : 2, 0, Math.PI * 2)
        ctx.fillStyle = isDark ? '#ffffff' : beamPrimary
        ctx.fill()
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw)
      }
    }

    draw()

    return () => {
      cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [visual, isDark])

  return (
    <canvas
      ref={canvasRef}
      className='pointer-events-none absolute inset-0 h-full w-full'
    />
  )
}

export function LoginWorkspacePreview() {
  const { i18n } = useTranslation('login')
  const { colorTheme } = useTheme()
  const isDark = useIsDarkMode()
  const visual = VAULT_THEMES[colorTheme] ?? VAULT_THEMES.amethyst
  const isZh = i18n.language?.startsWith('zh')
  const containerRef = useRef<HTMLDivElement>(null)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50 })

  const accentColor = isDark ? visual.accentTextDark : visual.accentTextLight
  const spotlightColor = isDark ? visual.spotlightDark : visual.spotlightLight

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = containerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width
    const ny = (e.clientY - rect.top) / rect.height
    setTilt({
      rx: (0.5 - ny) * 14,
      ry: (nx - 0.5) * 16,
      mx: nx * 100,
      my: ny * 100,
    })
  }

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 50 })
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ backgroundColor: isDark ? visual.bgDark : visual.bgLight }}
      className={cn(
        'relative flex h-full w-full flex-col justify-between overflow-hidden px-12 py-12 transition-colors duration-300 select-none xl:px-16 xl:py-14',
        isDark ? 'text-white' : 'text-foreground'
      )}
      aria-hidden='true'
    >
      <style>{`
        @keyframes freefs-orbit-cw {
          from { transform: translate(-50%, -50%) rotateZ(0deg); }
          to { transform: translate(-50%, -50%) rotateZ(360deg); }
        }
        @keyframes freefs-orbit-ccw {
          from { transform: translate(-50%, -50%) rotateZ(360deg); }
          to { transform: translate(-50%, -50%) rotateZ(0deg); }
        }
        @keyframes freefs-core-breathe {
          0%, 100% { transform: translateZ(92px) translateY(0px); }
          50% { transform: translateZ(104px) translateY(-4px); }
        }
        @keyframes freefs-scanline {
          0% { transform: translateX(-120%) skewX(-18deg); }
          100% { transform: translateX(260%) skewX(-18deg); }
        }
        .freefs-orbit-cw {
          animation: freefs-orbit-cw 26s linear infinite;
        }
        .freefs-orbit-ccw {
          animation: freefs-orbit-ccw 18s linear infinite;
        }
        .freefs-core-breathe {
          animation: freefs-core-breathe 5s ease-in-out infinite;
        }
        .freefs-scanline {
          animation: freefs-scanline 4.5s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .freefs-orbit-cw,
          .freefs-orbit-ccw,
          .freefs-core-breathe,
          .freefs-scanline {
            animation: none;
          }
        }
      `}</style>

      {/* 60fps 实时光学数据流画布 */}
      <OpticalVaultCanvas visual={visual} isDark={isDark} />

      {/* 随鼠标跟随的极细镜面聚光灯 */}
      <div
        className='pointer-events-none absolute inset-0 transition-opacity duration-300'
        style={{
          background: `radial-gradient(480px circle at ${tilt.mx}% ${tilt.my}%, ${spotlightColor}, transparent 65%)`,
        }}
      />

      {/* 顶部大标题排版 */}
      <div className='relative z-10 flex items-start justify-between gap-6'>
        <div className='max-w-xl'>
          <div
            className={cn(
              'inline-flex items-center gap-2.5 rounded-full border px-3 py-1 font-mono text-[11px] tracking-[0.14em] backdrop-blur-md',
              isDark
                ? 'border-white/12 bg-white/[0.04] text-zinc-300'
                : 'border-border/80 bg-white/85 text-muted-foreground shadow-2xs'
            )}
          >
            <span
              className='size-1.5 rounded-full'
              style={{
                backgroundColor: accentColor,
                boxShadow: `0 0 8px ${accentColor}`,
              }}
            />
            <span>FREE FS · ENGINE 3.0</span>
          </div>

          <h2
            className={cn(
              'mt-5 text-[34px] leading-[1.15] font-semibold tracking-[-0.03em] xl:text-[42px]',
              isDark ? 'text-white' : 'text-foreground'
            )}
          >
            {isZh ? (
              <>
                所有云端存储，
                <br />
                <span
                  className={cn(
                    'bg-clip-text text-transparent',
                    isDark
                      ? 'bg-gradient-to-r from-white via-zinc-200 to-zinc-500'
                      : 'bg-gradient-to-r from-foreground via-foreground/75 to-foreground/45'
                  )}
                >
                  汇于同一核心。
                </span>
              </>
            ) : (
              <>
                Every cloud storage,
                <br />
                <span
                  className={cn(
                    'bg-clip-text text-transparent',
                    isDark
                      ? 'bg-gradient-to-r from-white via-zinc-200 to-zinc-500'
                      : 'bg-gradient-to-r from-foreground via-foreground/75 to-foreground/45'
                  )}
                >
                  unified in one core.
                </span>
              </>
            )}
          </h2>
        </div>

        {/* 右上实时遥测徽章 */}
        <div
          className={cn(
            'hidden rounded-xl border px-3.5 py-2.5 text-right font-mono backdrop-blur-md xl:block',
            isDark
              ? 'border-white/10 bg-white/[0.03]'
              : 'border-border/80 bg-white/85 shadow-xs'
          )}
        >
          <div
            className={cn(
              'text-[10px] tracking-widest uppercase',
              isDark ? 'text-white/40' : 'text-muted-foreground'
            )}
          >
            THROUGHPUT
          </div>
          <div
            className={cn(
              'mt-0.5 text-sm font-semibold tabular-nums',
              isDark ? 'text-zinc-100' : 'text-foreground'
            )}
          >
            1.24 GB/s
          </div>
        </div>
      </div>

      {/* 中央：支持鼠标实时 3D 视差倾斜的精密玻璃存储矩阵 */}
      <div className='relative z-10 my-auto flex flex-1 items-center justify-center'>
        <div
          className='relative flex h-[340px] w-full max-w-[540px] items-center justify-center'
          style={{ perspective: '1100px' }}
        >
          <div
            className='relative size-[230px] transition-transform duration-200 ease-out sm:size-[250px]'
            style={{
              transformStyle: 'preserve-3d',
              transform: `rotateX(${56 + tilt.rx * 0.45}deg) rotateZ(${-38 + tilt.ry * 0.55}deg)`,
            }}
          >
            {/* 旋转双轨道精密雷达环 */}
            <div
              className={cn(
                'freefs-orbit-cw pointer-events-none absolute top-1/2 left-1/2 size-[330px] rounded-full border border-dashed',
                isDark ? 'border-white/20' : 'border-foreground/15'
              )}
              style={{ transform: 'translate(-50%, -50%) translateZ(20px)' }}
            />
            <div
              className={cn(
                'freefs-orbit-ccw pointer-events-none absolute top-1/2 left-1/2 size-[286px] rounded-full border',
                isDark ? 'border-white/12' : 'border-foreground/10'
              )}
              style={{ transform: 'translate(-50%, -50%) translateZ(48px)' }}
            >
              <span
                className='absolute -top-1 left-1/2 size-2 -translate-x-1/2 rounded-full'
                style={{
                  backgroundColor: isDark ? '#ffffff' : accentColor,
                  boxShadow: isDark
                    ? '0 0 12px rgba(255,255,255,0.85)'
                    : `0 0 10px ${accentColor}`,
                }}
              />
              <span
                className={cn(
                  'absolute -bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full',
                  isDark ? 'bg-zinc-400' : 'bg-foreground/30'
                )}
              />
            </div>

            {/* Layer 1（底层）：多云存储基座 */}
            <div
              className={cn(
                'absolute inset-0 rounded-[28px] border p-5',
                isDark
                  ? 'border-white/15 bg-gradient-to-br from-[#18181b] via-[#111113] to-[#09090b] shadow-[0_32px_64px_rgba(0,0,0,0.85)]'
                  : 'border-border/90 bg-gradient-to-br from-white via-[#fafafd] to-[#f1f1f7] shadow-[0_24px_48px_rgba(72,68,122,0.12)]'
              )}
              style={{ transform: 'translateZ(0px)' }}
            >
              <div className='grid h-full grid-cols-2 grid-rows-2 gap-2.5'>
                {['AWS S3', 'OSS', 'MINIO', 'LOCAL'].map((node, idx) => (
                  <div
                    key={node}
                    className={cn(
                      'flex flex-col justify-between rounded-xl border p-2.5',
                      isDark
                        ? 'border-white/10 bg-white/[0.03]'
                        : 'border-border/70 bg-muted/45'
                    )}
                  >
                    <div className='flex items-center justify-between'>
                      <span className='size-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.55)]' />
                      <span
                        className={cn(
                          'font-mono text-[9px]',
                          isDark ? 'text-white/35' : 'text-muted-foreground/70'
                        )}
                      >
                        0{idx + 1}
                      </span>
                    </div>
                    <span
                      className={cn(
                        'font-mono text-[11px] font-semibold tracking-wider',
                        isDark ? 'text-white/80' : 'text-foreground/85'
                      )}
                    >
                      {node}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Layer 2（中层）：光学磨砂玻璃路由层 + 扫光 */}
            <div
              className={cn(
                'absolute inset-3 overflow-hidden rounded-[24px] border backdrop-blur-md',
                isDark
                  ? 'border-white/20 bg-gradient-to-br from-white/[0.12] via-white/[0.05] to-[#09090b]/75 shadow-[0_20px_48px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.28)]'
                  : 'border-white/95 bg-gradient-to-br from-white/80 via-white/55 to-white/40 shadow-[0_14px_32px_rgba(72,68,122,0.09),inset_0_1px_0_rgba(255,255,255,0.95)]'
              )}
              style={{ transform: 'translateZ(46px)' }}
            >
              <div
                className={cn(
                  'freefs-scanline pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent to-transparent',
                  isDark ? 'via-white/25' : 'via-white/80'
                )}
              />
              <div className='flex h-full flex-col justify-between p-4'>
                <div
                  className={cn(
                    'flex items-center justify-between font-mono text-[10px]',
                    isDark ? 'text-zinc-300' : 'text-muted-foreground'
                  )}
                >
                  <span>ROUTING MESH</span>
                  <span>TLS 1.3</span>
                </div>
                <div className='space-y-1.5'>
                  <div
                    className={cn(
                      'h-1 w-3/4 rounded-full',
                      isDark ? 'bg-white/15' : 'bg-foreground/10'
                    )}
                  />
                  <div
                    className={cn(
                      'h-1 w-1/2 rounded-full',
                      isDark ? 'bg-white/35' : 'bg-foreground/20'
                    )}
                  />
                </div>
              </div>
            </div>

            {/* Layer 3（顶层悬浮）：主题自适应 Free FS 核心引擎 */}
            <div
              className={cn(
                'freefs-core-breathe absolute top-1/2 left-1/2 -mt-10 -ml-10 flex size-20 items-center justify-center rounded-[22px] border',
                isDark
                  ? 'border-white/45 shadow-[0_18px_45px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,255,255,0.65)]'
                  : 'border-white/80 shadow-[0_16px_36px_rgba(106,87,245,0.28),inset_0_1px_1px_rgba(255,255,255,0.7)]'
              )}
              style={{
                background: visual.coreBg,
                color: visual.coreLogoColor,
              }}
            >
              <Logo className='size-11' glyphColor={visual.coreGlyphColor} />
            </div>
          </div>

          {/* 左右悬浮遥测浮标 */}
          <div
            className={cn(
              'pointer-events-none absolute top-6 left-2 hidden rounded-xl border px-3 py-2 font-mono text-[11px] backdrop-blur-md sm:block',
              isDark
                ? 'border-white/10 bg-[#111113]/85'
                : 'border-border/80 bg-white/90 shadow-sm'
            )}
          >
            <div
              className={cn(
                'flex items-center gap-2',
                isDark ? 'text-white/90' : 'text-foreground'
              )}
            >
              <span
                className='size-1.5 rounded-full'
                style={{ backgroundColor: accentColor }}
              />
              <span>{isZh ? '分片极速上传' : 'Chunked Upload'}</span>
            </div>
            <div
              className={cn(
                'mt-0.5 text-[10px]',
                isDark ? 'text-white/45' : 'text-muted-foreground'
              )}
            >
              SHA-256 · Instant Dedupe
            </div>
          </div>

          <div
            className={cn(
              'pointer-events-none absolute right-2 bottom-6 hidden rounded-xl border px-3 py-2 font-mono text-[11px] backdrop-blur-md sm:block',
              isDark
                ? 'border-white/10 bg-[#111113]/85'
                : 'border-border/80 bg-white/90 shadow-sm'
            )}
          >
            <div
              className={cn(
                'flex items-center gap-2',
                isDark ? 'text-white/90' : 'text-foreground'
              )}
            >
              <span className='size-1.5 rounded-full bg-emerald-500' />
              <span>{isZh ? '4 节点在线' : '4 Backends Ready'}</span>
            </div>
            <div
              className={cn(
                'mt-0.5 text-[10px]',
                isDark ? 'text-white/45' : 'text-muted-foreground'
              )}
            >
              S3 · OSS · MinIO · Local
            </div>
          </div>
        </div>
      </div>

      {/* 底部：精密特性栏 */}
      <div
        className={cn(
          'relative z-10 grid grid-cols-3 gap-6 border-t pt-6',
          isDark ? 'border-white/10' : 'border-border/70'
        )}
      >
        <div>
          <div
            className={cn(
              'font-mono text-xs',
              isDark ? 'text-zinc-400' : 'text-muted-foreground'
            )}
          >
            01
          </div>
          <div
            className={cn(
              'mt-1 text-compact font-medium',
              isDark ? 'text-white/90' : 'text-foreground/90'
            )}
          >
            {isZh ? '多云存储统一调度' : 'Multi-cloud routing'}
          </div>
        </div>
        <div>
          <div
            className={cn(
              'font-mono text-xs',
              isDark ? 'text-zinc-400' : 'text-muted-foreground'
            )}
          >
            02
          </div>
          <div
            className={cn(
              'mt-1 text-compact font-medium',
              isDark ? 'text-white/90' : 'text-foreground/90'
            )}
          >
            {isZh ? '断点续传与秒传' : 'Resumable & dedupe'}
          </div>
        </div>
        <div>
          <div
            className={cn(
              'font-mono text-xs',
              isDark ? 'text-zinc-400' : 'text-muted-foreground'
            )}
          >
            03
          </div>
          <div
            className={cn(
              'mt-1 text-compact font-medium',
              isDark ? 'text-white/90' : 'text-foreground/90'
            )}
          >
            {isZh ? '团队空间与审计' : 'Workspaces & RBAC'}
          </div>
        </div>
      </div>
    </div>
  )
}
