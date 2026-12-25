import { useId } from 'react'

export function Logo({
  className,
  glyphColor = 'var(--primary-foreground)',
}: {
  className?: string
  glyphColor?: string
}) {
  const uid = useId().replace(/:/g, '')
  const sheenId = `ffs-sheen-${uid}`
  const rimId = `ffs-rim-${uid}`

  return (
    <svg
      xmlns='http://www.w3.org/2000/svg'
      viewBox='0 0 64 64'
      fill='none'
      className={className}
      role='img'
      aria-label='Free FS'
    >
      <defs>
        <linearGradient id={sheenId} x1='32' y1='1' x2='32' y2='63' gradientUnits='userSpaceOnUse'>
          <stop offset='0%' stopColor='#FFFFFF' stopOpacity='0.2' />
          <stop offset='48%' stopColor='#FFFFFF' stopOpacity='0.03' />
          <stop offset='100%' stopColor='#000000' stopOpacity='0.14' />
        </linearGradient>
        <linearGradient id={rimId} x1='32' y1='1' x2='32' y2='63' gradientUnits='userSpaceOnUse'>
          <stop offset='0%' stopColor='#FFFFFF' stopOpacity='0.28' />
          <stop offset='100%' stopColor='#FFFFFF' stopOpacity='0.04' />
        </linearGradient>
      </defs>

      {/* Continuous superellipse (squircle) chassis */}
      <path
        d='M 32 1 C 48.2 1, 55.6 1, 59.3 4.7 C 63 8.4, 63 15.8, 63 32 C 63 48.2, 63 55.6, 59.3 59.3 C 55.6 63, 48.2 63, 32 63 C 15.8 63, 8.4 63, 4.7 59.3 C 1 55.6, 1 48.2, 1 32 C 1 15.8, 1 8.4, 4.7 4.7 C 8.4 1, 15.8 1, 32 1 Z'
        fill='currentColor'
      />
      <path
        d='M 32 1 C 48.2 1, 55.6 1, 59.3 4.7 C 63 8.4, 63 15.8, 63 32 C 63 48.2, 63 55.6, 59.3 59.3 C 55.6 63, 48.2 63, 32 63 C 15.8 63, 8.4 63, 4.7 59.3 C 1 55.6, 1 48.2, 1 32 C 1 15.8, 1 8.4, 4.7 4.7 C 8.4 1, 15.8 1, 32 1 Z'
        fill={`url(#${sheenId})`}
      />
      <path
        d='M 32 1.75 C 47.9 1.75, 55.1 1.75, 58.65 5.35 C 62.25 8.9, 62.25 16.1, 62.25 32 C 62.25 47.9, 62.25 55.1, 58.65 58.65 C 55.1 62.25, 47.9 62.25, 32 62.25 C 16.1 62.25, 8.9 62.25, 5.35 58.65 C 1.75 55.1, 1.75 47.9, 1.75 32 C 1.75 16.1, 1.75 8.9, 5.35 5.35 C 8.9 1.75, 16.1 1.75, 32 1.75 Z'
        stroke={`url(#${rimId})`}
        strokeWidth='1.25'
      />

      {/* Top file-plate blade with 45° chamfered document corner */}
      <path
        d='M 19.75 16 H 41.2 L 47 21.8 V 22.25 C 47 23.49 45.99 24.5 44.75 24.5 H 19.75 C 18.23 24.5 17 23.27 17 21.75 V 18.75 C 17 17.23 18.23 16 19.75 16 Z'
        fill={glyphColor}
      />

      {/* Middle storage-layer bar + routing node */}
      <rect
        x='17'
        y='28'
        width='18.5'
        height='8'
        rx='2.75'
        fill={glyphColor}
        fillOpacity='0.94'
      />
      <circle
        cx='43'
        cy='32'
        r='4'
        fill={glyphColor}
        fillOpacity='0.68'
      />

      {/* Bottom anchor stem */}
      <rect
        x='17'
        y='39.5'
        width='10'
        height='8.5'
        rx='2.75'
        fill={glyphColor}
        fillOpacity='0.86'
      />
    </svg>
  )
}
