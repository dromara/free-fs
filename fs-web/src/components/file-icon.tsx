import React from 'react'
import Folder from './Folder'

interface FileIconProps {
  type: string
  className?: string
  size?: number
}

type FileCategory =
  | 'folder'
  | 'pdf'
  | 'document'
  | 'excel'
  | 'ppt'
  | 'image'
  | 'video'
  | 'audio'
  | 'code'
  | 'archive'
  | 'database'
  | 'text'
  | 'log'
  | 'font'
  | 'link'
  | 'default'

interface CategoryVisual {
  /** 实心徽标主色（高辨识度但不刺眼） */
  badgeFill: string
  /** 徽标文字色（默认白色，跟随品牌色时自动使用 primary-foreground） */
  badgeText?: string
  /** 上半区极简图形的淡色 */
  glyphStroke: string
  fallbackLabel: string
}

const CATEGORY_VISUALS: Record<Exclude<FileCategory, 'folder'>, CategoryVisual> = {
  pdf: {
    badgeFill: 'var(--danger-solid)',
    glyphStroke: 'var(--danger-solid)',
    fallbackLabel: 'PDF',
  },
  document: {
    badgeFill: 'var(--brand-solid)',
    badgeText: 'var(--primary-foreground)',
    glyphStroke: 'var(--brand-solid)',
    fallbackLabel: 'DOC',
  },
  excel: {
    badgeFill: 'var(--success-solid)',
    glyphStroke: 'var(--success-solid)',
    fallbackLabel: 'XLS',
  },
  ppt: {
    badgeFill: 'var(--warning-solid)',
    glyphStroke: 'var(--warning-solid)',
    fallbackLabel: 'PPT',
  },
  image: {
    badgeFill: 'var(--chart-2)',
    glyphStroke: 'var(--chart-2)',
    fallbackLabel: 'IMG',
  },
  video: {
    badgeFill: 'var(--chart-4)',
    glyphStroke: 'var(--chart-4)',
    fallbackLabel: 'VID',
  },
  audio: {
    badgeFill: 'var(--chart-5)',
    glyphStroke: 'var(--chart-5)',
    fallbackLabel: 'AUD',
  },
  code: {
    badgeFill: '#334155',
    glyphStroke: 'var(--muted-foreground)',
    fallbackLabel: 'CODE',
  },
  archive: {
    badgeFill: '#8B6538',
    glyphStroke: '#8B6538',
    fallbackLabel: 'ZIP',
  },
  database: {
    badgeFill: '#475569',
    glyphStroke: 'var(--muted-foreground)',
    fallbackLabel: 'DB',
  },
  text: {
    badgeFill: '#64748B',
    glyphStroke: 'var(--muted-foreground)',
    fallbackLabel: 'TXT',
  },
  log: {
    badgeFill: '#64748B',
    glyphStroke: 'var(--muted-foreground)',
    fallbackLabel: 'LOG',
  },
  font: {
    badgeFill: '#475569',
    glyphStroke: 'var(--muted-foreground)',
    fallbackLabel: 'FONT',
  },
  link: {
    badgeFill: 'var(--brand-solid)',
    glyphStroke: 'var(--brand-solid)',
    fallbackLabel: 'LINK',
  },
  default: {
    badgeFill: '#64748B',
    glyphStroke: 'var(--muted-foreground)',
    fallbackLabel: 'FILE',
  },
}

/** 列表小尺寸（<= 28px）锐利矢量文件夹 */
function CompactFolderGlyph({
  size,
  className,
}: {
  size: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      className={className}
      aria-hidden='true'
    >
      <path
        d='M3 6.2C3 5.09543 3.89543 4.2 5 4.2H9.17157C9.70201 4.2 10.2107 4.41071 10.5858 4.78579L11.7142 5.91421C12.0893 6.28929 12.598 6.5 13.1284 6.5H19C20.1046 6.5 21 7.39543 21 8.5V10H3V6.2Z'
        fill='var(--folder-back)'
      />
      <rect
        x='2.5'
        y='8'
        width='19'
        height='12'
        rx='2.5'
        fill='var(--folder)'
      />
      <path
        d='M4.5 9.2H19.5'
        stroke='rgba(255,255,255,0.32)'
        strokeWidth='1'
        strokeLinecap='round'
      />
    </svg>
  )
}

/** 列表小尺寸（<= 28px）文件图标：纸张轮廓 + 实心语义色条，18px 下扫视一眼辨认 */
function CompactFileGlyph({
  category,
  size,
  className,
}: {
  category: Exclude<FileCategory, 'folder'>
  size: number
  className?: string
}) {
  const { badgeFill } = CATEGORY_VISUALS[category]

  return (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      className={className}
      aria-hidden='true'
    >
      {/* 纸张底面 */}
      <path
        d='M5.5 2.5H14.2L19.5 7.8V19.75C19.5 20.7165 18.7165 21.5 17.75 21.5H6.25C5.2835 21.5 4.5 20.7165 4.5 19.75V4.25C4.5 3.2835 5.2835 2.5 6.25 2.5H5.5Z'
        fill='var(--card)'
        stroke='var(--stroke-strong)'
        strokeWidth='1.25'
        strokeLinejoin='round'
      />
      {/* 折角 */}
      <path
        d='M14 2.7V7C14 7.55228 14.4477 8 15 8H19.3L14 2.7Z'
        fill='var(--muted)'
      />
      <path
        d='M14 2.7V7C14 7.55228 14.4477 8 15 8H19.3'
        stroke='var(--stroke-strong)'
        strokeWidth='1.15'
        strokeLinejoin='round'
      />
      {/* 纸面细文线 */}
      <path
        d='M7.8 10.6H13.4'
        stroke='var(--stroke-strong)'
        strokeWidth='1.25'
        strokeLinecap='round'
      />
      {/* 实心语义色块角标（高辨识度，不占满整纸） */}
      <rect x='7' y='13.6' width='10' height='5' rx='1.5' fill={badgeFill} />
      <path
        d='M9.5 16.1H14.5'
        stroke='#FFFFFF'
        strokeWidth='1.35'
        strokeLinecap='round'
      />
    </svg>
  )
}

/**
 * 网格/详情大尺寸（> 28px）文件图标：
 * macOS Finder 实体纸张质感（真实接触阴影 + 折角投影 + 纸面纹理线条 + 高对比实心类型徽标）
 */
function FullFileGlyph({
  category,
  label,
  size,
  className,
}: {
  category: Exclude<FileCategory, 'folder'>
  label: string
  size: number
  className?: string
}) {
  const { badgeFill, badgeText = '#FFFFFF', glyphStroke } =
    CATEGORY_VISUALS[category]
  const width = Math.round((size * 52) / 60)

  return (
    <svg
      width={width}
      height={size}
      viewBox='0 0 52 60'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      className={className}
      style={{
        filter:
          'drop-shadow(0 3px 6px rgba(16, 24, 40, 0.08)) drop-shadow(0 1px 2px rgba(16, 24, 40, 0.06))',
      }}
      aria-hidden='true'
    >
      {/* 纸张主体：微带厚度的立体纸卡 */}
      <path
        d='M9 2.5H32.5L47.5 17.5V52.5C47.5 55.2614 45.2614 57.5 42.5 57.5H9C6.23858 57.5 4 55.2614 4 52.5V7.5C4 4.73858 6.23858 2.5 9 2.5Z'
        fill='var(--card)'
        stroke='var(--stroke-base)'
        strokeWidth='1.2'
        strokeLinejoin='round'
      />

      {/* 折角下方柔阴影，营造真实折纸立体感 */}
      <path
        d='M32.5 17.5H47.5L47.5 21.5L35 19.5C33.4 19.2 32.5 18.4 32.5 17.5Z'
        fill='rgba(16, 24, 40, 0.06)'
      />

      {/* 右上折角 */}
      <path
        d='M32.5 2.7V13.5C32.5 15.7091 34.2909 17.5 36.5 17.5H47.3L32.5 2.7Z'
        fill='var(--muted)'
      />
      <path
        d='M32.5 2.7V13.5C32.5 15.7091 34.2909 17.5 36.5 17.5H47.3'
        stroke='var(--stroke-base)'
        strokeWidth='1.2'
        strokeLinejoin='round'
      />

      {/* 纸面中上部：精致细线类型图形 */}
      <g
        transform='translate(17, 15)'
        stroke={glyphStroke}
        strokeWidth='1.65'
        strokeLinecap='round'
        strokeLinejoin='round'
        opacity='0.85'
      >
        {category === 'pdf' && (
          <>
            <path d='M2 4H14' />
            <path d='M2 8.5H14' />
            <path d='M2 13H9.5' />
          </>
        )}
        {category === 'document' && (
          <>
            <path d='M2 4H14' />
            <path d='M2 8.5H14' />
            <path d='M2 13H10' />
          </>
        )}
        {category === 'excel' && (
          <>
            <rect x='1.5' y='2' width='14' height='12' rx='2' />
            <path d='M1.5 8H15.5M8.5 2V14' />
          </>
        )}
        {category === 'ppt' && (
          <>
            <rect x='1.5' y='2' width='14' height='9.5' rx='2' />
            <path d='M5.5 14.5L8.5 11.5L11.5 14.5' />
          </>
        )}
        {category === 'image' && (
          <>
            <rect x='1.5' y='2' width='14' height='12' rx='2' />
            <circle cx='5.8' cy='6' r='1.2' fill={glyphStroke} stroke='none' />
            <path d='M2.5 12.2L6.8 8.2L9.8 10.8L12.2 8.6L15 12.2' />
          </>
        )}
        {category === 'video' && (
          <>
            <rect x='1.5' y='2' width='14' height='12' rx='2.5' />
            <path
              d='M6.8 5.2L11.8 8L6.8 10.8V5.2Z'
              fill={glyphStroke}
              stroke='none'
            />
          </>
        )}
        {category === 'audio' && (
          <>
            <path d='M3 10.5V6.5' />
            <path d='M6.7 13V3' />
            <path d='M10.3 11.5V4.8' />
            <path d='M14 9.8V7' />
          </>
        )}
        {category === 'code' && (
          <>
            <path d='M5.5 4.5L1.8 8.2L5.5 11.9' />
            <path d='M11.5 4.5L15.2 8.2L11.5 11.9' />
            <path d='M9.5 3.2L7.5 13.2' />
          </>
        )}
        {category === 'archive' && (
          <>
            <rect x='3.2' y='2' width='10.6' height='12' rx='2' />
            <path d='M8.5 2V14' strokeDasharray='2 2' />
          </>
        )}
        {category === 'database' && (
          <>
            <ellipse cx='8.5' cy='4' rx='5.8' ry='2' />
            <path d='M2.7 4V11.8C2.7 12.9 5.3 13.8 8.5 13.8C11.7 13.8 14.3 12.9 14.3 11.8V4' />
            <path d='M2.7 7.9C2.7 9 5.3 9.9 8.5 9.9C11.7 9.9 14.3 9 14.3 7.9' />
          </>
        )}
        {category === 'font' && (
          <>
            <path d='M3.2 13L8.5 2.5L13.8 13' />
            <path d='M5.4 9.5H11.6' />
          </>
        )}
        {category === 'link' && (
          <>
            <path d='M6.5 10.2L10.5 6.2' />
            <path d='M5.8 7L4.2 8.6C3 9.8 3 11.8 4.2 13C5.4 14.2 7.4 14.2 8.6 13L10.2 11.4' />
            <path d='M11.2 9.5L12.8 7.9C14 6.7 14 4.7 12.8 3.5C11.6 2.3 9.6 2.3 8.4 3.5L6.8 5.1' />
          </>
        )}
        {(category === 'text' || category === 'log' || category === 'default') && (
          <>
            <path d='M2.5 4.2H14.5' />
            <path d='M2.5 8.5H14.5' />
            <path d='M2.5 12.8H10' />
          </>
        )}
      </g>

      {/* 底部高对比实心类型徽标：视觉锚点，一眼识别文件格式 */}
      <rect x='1' y='35' width='38' height='15' rx='4.5' fill={badgeFill} />
      <text
        x='20'
        y='45.4'
        textAnchor='middle'
        fill={badgeText}
        fontSize='9.2'
        fontWeight='700'
        fontFamily='var(--font-sans)'
        letterSpacing='0.04em'
      >
        {label}
      </text>
    </svg>
  )
}

function getBadgeLabel(
  rawType: string,
  category: Exclude<FileCategory, 'folder'>
): string {
  const clean = rawType.replace(/^\./, '').trim().toUpperCase()
  if (
    clean &&
    clean !== 'DEFAULT' &&
    clean.length <= 4 &&
    /^[A-Z0-9]+$/.test(clean)
  ) {
    return clean
  }
  return CATEGORY_VISUALS[category].fallbackLabel
}

/**
 * 统一的文件图标组件
 * macOS Finder 实体纸张质感 + 实心语义格式徽标，按尺寸自动分档渲染
 */
export const FileIcon: React.FC<FileIconProps> = ({
  type,
  className = '',
  size = 48,
}) => {
  const category = getIconType(type)

  if (category === 'folder') {
    if (size <= 28) {
      return <CompactFolderGlyph size={size} className={className} />
    }
    const scale = size / 100
    return (
      <div className={className} style={{ display: 'inline-block' }}>
        <Folder size={scale} />
      </div>
    )
  }

  if (size <= 28) {
    return (
      <CompactFileGlyph category={category} size={size} className={className} />
    )
  }

  const label = getBadgeLabel(type, category)
  return (
    <FullFileGlyph
      category={category}
      label={label}
      size={size}
      className={className}
    />
  )
}

function getIconType(type: string): FileCategory {
  const lowerType = (type || '').replace(/^\./, '').toLowerCase()

  if (lowerType === 'dir' || lowerType === 'folder') return 'folder'

  const codeTypes = [
    'js',
    'jsx',
    'ts',
    'tsx',
    'vue',
    'py',
    'java',
    'cpp',
    'c',
    'h',
    'cs',
    'php',
    'rb',
    'go',
    'rs',
    'swift',
    'kt',
    'scala',
    'sh',
    'bash',
    'json',
    'xml',
    'yaml',
    'yml',
    'toml',
    'css',
    'scss',
    'sass',
    'less',
    'html',
    'htm',
    'r',
    'dart',
    'lua',
  ]
  if (codeTypes.includes(lowerType)) return 'code'

  const imageTypes = [
    'jpg',
    'jpeg',
    'png',
    'gif',
    'bmp',
    'svg',
    'webp',
    'ico',
    'tiff',
    'tif',
    'heic',
    'heif',
  ]
  if (imageTypes.includes(lowerType)) return 'image'

  const videoTypes = [
    'mp4',
    'avi',
    'mov',
    'wmv',
    'flv',
    'mkv',
    'webm',
    'm4v',
    'mpg',
    'mpeg',
    '3gp',
    'ogv',
  ]
  if (videoTypes.includes(lowerType)) return 'video'

  const audioTypes = [
    'mp3',
    'wav',
    'flac',
    'aac',
    'ogg',
    'wma',
    'm4a',
    'opus',
    'ape',
    'alac',
  ]
  if (audioTypes.includes(lowerType)) return 'audio'

  const documentTypes = ['doc', 'docx', 'odt', 'rtf', 'pages']
  if (documentTypes.includes(lowerType)) return 'document'

  const spreadsheetTypes = [
    'xls',
    'xlsx',
    'csv',
    'ods',
    'numbers',
    'tsv',
    'xlsm',
    'xlsb',
  ]
  if (spreadsheetTypes.includes(lowerType)) return 'excel'

  const presentationTypes = ['ppt', 'pptx', 'odp', 'key']
  if (presentationTypes.includes(lowerType)) return 'ppt'

  if (lowerType === 'pdf') return 'pdf'

  const textTypes = ['txt', 'md', 'ini', 'cfg', 'conf', 'env']
  if (textTypes.includes(lowerType)) return 'text'

  if (lowerType === 'log') return 'log'

  if (lowerType === 'url' || lowerType === 'lnk' || lowerType === 'link')
    return 'link'

  const archiveTypes = [
    'zip',
    'rar',
    '7z',
    'tar',
    'gz',
    'bz2',
    'xz',
    'iso',
    'dmg',
  ]
  if (archiveTypes.includes(lowerType)) return 'archive'

  const databaseTypes = [
    'db',
    'sqlite',
    'sqlite3',
    'mdb',
    'accdb',
    'sql',
    'dbf',
    'mdf',
    'ldf',
  ]
  if (databaseTypes.includes(lowerType)) return 'database'

  const fontTypes = ['ttf', 'otf', 'woff', 'woff2', 'eot', 'fon', 'fnt']
  if (fontTypes.includes(lowerType)) return 'font'

  return 'default'
}
