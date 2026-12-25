import { Database, HardDrive } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StoragePlatformLogoProps {
  identifier?: string
  name?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

type BrandKey =
  | 'aliyun'
  | 'tencent'
  | 'huawei'
  | 'qiniu'
  | 'minio'
  | 'rustfs'
  | 'aws'
  | 'cloudflare'
  | 'local'
  | 'generic'

function detectBrand(identifier = '', name = ''): BrandKey {
  const key = `${identifier} ${name}`.toLowerCase()
  if (key.includes('aliyun') || key.includes('阿里云') || key.includes('oss')) {
    return 'aliyun'
  }
  if (key.includes('tencent') || key.includes('腾讯') || key.includes('cos')) {
    return 'tencent'
  }
  if (key.includes('huawei') || key.includes('华为') || key.includes('obs')) {
    return 'huawei'
  }
  if (key.includes('qiniu') || key.includes('七牛') || key.includes('kodo')) {
    return 'qiniu'
  }
  if (key.includes('minio')) {
    return 'minio'
  }
  if (key.includes('rustfs')) {
    return 'rustfs'
  }
  if (key.includes('cloudflare') || key.includes('r2')) {
    return 'cloudflare'
  }
  if (key.includes('aws') || key.includes('amazon') || key === 's3') {
    return 'aws'
  }
  if (key.includes('local') || key.includes('本地')) {
    return 'local'
  }
  return 'generic'
}

const SIZE_MAP = {
  sm: { box: 'size-9 rounded-lg', svg: 'size-5' },
  md: { box: 'size-10 rounded-xl', svg: 'size-[22px]' },
  lg: { box: 'size-12 rounded-xl', svg: 'size-6' },
} as const

/**
 * 阿里云 OSS — 经典橙色 [- ] 云括号标识
 */
function AliyunLogo({ className }: { className?: string }) {
  return (
    <svg viewBox='0 0 32 32' fill='none' className={className} aria-hidden='true'>
      <path
        d='M9.2 9H6.5C4.567 9 3 10.567 3 12.5v7C3 21.433 4.567 23 6.5 23h2.7c.72 0 1.3-.58 1.3-1.3v-.4c0-.72-.58-1.3-1.3-1.3H7.4c-.77 0-1.4-.63-1.4-1.4v-5.2c0-.77.63-1.4 1.4-1.4h1.8c.72 0 1.3-.58 1.3-1.3v-.4c0-.72-.58-1.3-1.3-1.3Z'
        fill='#FF6A00'
      />
      <path
        d='M22.8 9h2.7c1.933 0 3.5 1.567 3.5 3.5v7c0 1.933-1.567 3.5-3.5 3.5h-2.7c-.72 0-1.3-.58-1.3-1.3v-.4c0-.72.58-1.3 1.3-1.3h1.8c.77 0 1.4-.63 1.4-1.4v-5.2c0-.77-.63-1.4-1.4-1.4h-1.8c-.72 0-1.3-.58-1.3-1.3v-.4c0-.72.58-1.3 1.3-1.3Z'
        fill='#FF6A00'
      />
      <rect x='11.2' y='14.4' width='9.6' height='3.2' rx='1.6' fill='#FF6A00' />
    </svg>
  )
}

/**
 * 腾讯云 COS — 经典蓝色双层云形标识
 */
function TencentLogo({ className }: { className?: string }) {
  return (
    <svg viewBox='0 0 32 32' fill='none' className={className} aria-hidden='true'>
      <path
        d='M13.2 10.2c2.9-2.8 7.5-2.6 10.2.4 1.1 1.2 1.7 2.8 1.7 4.4 2.2.5 3.9 2.4 3.9 4.8 0 2.7-2.2 4.9-4.9 4.9H11.8c-1.1 0-2-.9-2-2 0-.6.3-1.2.7-1.5l1.9-1.4h11.3c1.1 0 2-.9 2-2s-.9-2-2-2h-1.8l-.1-1.3c-.2-2-1.8-3.6-3.9-3.6-1.4 0-2.7.7-3.4 1.9l-2.1 3.3-3.4-2.1 2.2-3.8Z'
        fill='#006EFF'
      />
      <path
        d='M10.1 14.1c-3.1.2-5.6 2.8-5.6 6 0 2.6 1.7 4.8 4 5.6l3.3-5.2-1.7-6.4Z'
        fill='#00A4FF'
      />
    </svg>
  )
}

/**
 * 华为云 OBS — 经典绯红扇形花瓣标识
 */
function HuaweiLogo({ className }: { className?: string }) {
  return (
    <svg viewBox='0 0 32 32' fill='none' className={className} aria-hidden='true'>
      <g fill='#CF0A2C'>
        <path d='M15.4 22.8c-.3-5.3-1.9-11.1-3.9-14.3 1.7-.9 3.6-.6 4.1 1.4.6 2.5.4 8.2-.2 12.9Z' />
        <path d='M16.6 22.8c.3-5.3 1.9-11.1 3.9-14.3-1.7-.9-3.6-.6-4.1 1.4-.6 2.5-.4 8.2.2 12.9Z' />
        <path d='M14.1 23.2c-2.6-4.3-6.7-8.7-9.8-10.3 1.1-1.6 3-2.1 4.4-.7 1.8 1.8 4.1 6.7 5.4 11Z' />
        <path d='M17.9 23.2c2.6-4.3 6.7-8.7 9.8-10.3-1.1-1.6-3-2.1-4.4-.7-1.8 1.8-4.1 6.7-5.4 11Z' />
        <path d='M12.9 24c-3.8-2.3-8.1-4-10.2-4.2.3-1.7 1.6-2.8 3.3-2.4 2.2.5 5 3.6 6.9 6.6Z' />
        <path d='M19.1 24c3.8-2.3 8.1-4 10.2-4.2-.3-1.7-1.6-2.8-3.3-2.4-2.2.5-5 3.6-6.9 6.6Z' />
      </g>
    </svg>
  )
}

/**
 * 七牛云 Kodo — 经典青蓝几何飞鸟云标识
 */
function QiniuLogo({ className }: { className?: string }) {
  return (
    <svg viewBox='0 0 32 32' fill='none' className={className} aria-hidden='true'>
      <path
        d='M26.5 11.2c-2.6.5-5.6 2.1-8.2 4.6l-2.4-4.7c-.6-1.2-2.1-1.6-3.2-.9L5.5 15c1.8-.3 4.1.2 5.9 1.6l-2.1 6.1c-.4 1.1.7 2.1 1.8 1.6l5.4-2.6c1.9 1.3 4.3 1.9 6.8 1.4 3.4-.7 5.7-3.6 5.2-6.9-.3-2.1-1.4-3.8-2-5Z'
        fill='#07BEFF'
      />
      <path
        d='M18.3 15.8c-2.4 2.3-4.6 5-6 7.8l4.2-2c1.8 1.1 4 1.6 6.2 1.2-2.3-1.5-3.8-4.1-4.4-7Z'
        fill='#0088E8'
      />
    </svg>
  )
}

/**
 * MinIO — 经典绯红极简飞鸟 M 标识
 */
function MinioLogo({ className }: { className?: string }) {
  return (
    <svg viewBox='0 0 32 32' fill='none' className={className} aria-hidden='true'>
      <path
        d='M6 23.5V10.8c0-1.2 1.4-1.8 2.3-1.1L16 16l7.7-6.3c.9-.7 2.3-.1 2.3 1.1v12.7c0 .8-.7 1.5-1.5 1.5h-1.4c-.8 0-1.5-.7-1.5-1.5v-6.9l-4.6 3.8c-.6.5-1.4.5-2 0l-4.6-3.8v6.9c0 .8-.7 1.5-1.5 1.5H7.5c-.8 0-1.5-.7-1.5-1.5Z'
        fill='#C72E49'
      />
      <circle cx='16' cy='8.2' r='2.1' fill='#C72E49' />
    </svg>
  )
}

/**
 * RustFS — 铁锈橙几何块状 R + 存储节点标识
 */
function RustFSLogo({ className }: { className?: string }) {
  return (
    <svg viewBox='0 0 32 32' fill='none' className={className} aria-hidden='true'>
      <rect x='4' y='4' width='24' height='24' rx='6' fill='#E44D26' fillOpacity='0.12' />
      <path
        d='M9.5 23V9h7.4c3.2 0 5.3 1.7 5.3 4.5 0 2-1.1 3.4-2.9 4l3.5 5.5h-3.6l-3-5h-3.5v5H9.5Zm3.2-7.6h3.9c1.5 0 2.4-.7 2.4-1.9s-.9-1.9-2.4-1.9h-3.9v3.8Z'
        fill='#D9431F'
      />
    </svg>
  )
}

/**
 * AWS S3 — 经典琥珀橙对象存储桶标识
 */
function AwsS3Logo({ className }: { className?: string }) {
  return (
    <svg viewBox='0 0 32 32' fill='none' className={className} aria-hidden='true'>
      <path
        d='M16 5.5 6.5 9.8v12.4L16 26.5l9.5-4.3V9.8L16 5.5Z'
        fill='#FF9900'
        fillOpacity='0.18'
      />
      <path
        d='M16 5.5 6.5 9.8 16 14l9.5-4.2L16 5.5Z'
        fill='#FF9900'
      />
      <path
        d='M6.5 9.8v12.4L16 26.5V14L6.5 9.8Z'
        fill='#E67E00'
      />
      <path
        d='M25.5 9.8v12.4L16 26.5V14l9.5-4.2Z'
        fill='#FFB444'
      />
    </svg>
  )
}

/**
 * Cloudflare R2 — 经典橙色云盾标识
 */
function CloudflareLogo({ className }: { className?: string }) {
  return (
    <svg viewBox='0 0 32 32' fill='none' className={className} aria-hidden='true'>
      <path
        d='M22.8 21.8H8.6c-2.2 0-4.1-1.7-4.1-3.9 0-1.9 1.4-3.5 3.2-3.8.5-3.2 3.3-5.6 6.7-5.6 3 0 5.5 1.9 6.4 4.6.6-.2 1.2-.3 1.9-.3 2.7 0 4.8 2 4.8 4.5s-2.1 4.5-4.7 4.5Z'
        fill='#F38020'
      />
      <path
        d='M24.2 15.8c.5-.2 1-.3 1.6-.3 1.5 0 2.7 1.2 2.7 2.6 0 1.4-1.2 2.6-2.7 2.6h-3.6l2-4.9Z'
        fill='#FAAE40'
      />
    </svg>
  )
}

export function StoragePlatformLogo({
  identifier,
  name,
  size = 'md',
  className,
}: StoragePlatformLogoProps) {
  const brand = detectBrand(identifier, name)
  const dims = SIZE_MAP[size]

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center border border-border/70 bg-background shadow-[0_1px_2px_rgba(16,18,30,0.04)]',
        dims.box,
        className
      )}
    >
      {brand === 'aliyun' && <AliyunLogo className={dims.svg} />}
      {brand === 'tencent' && <TencentLogo className={dims.svg} />}
      {brand === 'huawei' && <HuaweiLogo className={dims.svg} />}
      {brand === 'qiniu' && <QiniuLogo className={dims.svg} />}
      {brand === 'minio' && <MinioLogo className={dims.svg} />}
      {brand === 'rustfs' && <RustFSLogo className={dims.svg} />}
      {brand === 'aws' && <AwsS3Logo className={dims.svg} />}
      {brand === 'cloudflare' && <CloudflareLogo className={dims.svg} />}
      {brand === 'local' && (
        <HardDrive
          className={cn(dims.svg, 'text-brand')}
          strokeWidth={1.85}
        />
      )}
      {brand === 'generic' && (
        <Database
          className={cn(dims.svg, 'text-muted-foreground')}
          strokeWidth={1.85}
        />
      )}
    </div>
  )
}
