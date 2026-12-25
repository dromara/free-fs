import { Cloud, Database, HardDrive, Server, type LucideIcon } from 'lucide-react'
import type { ConfigScheme } from '@/types/storage'

export function isSensitiveField(identifier: string): boolean {
  const value = identifier.toLowerCase()
  return (
    value.includes('secret') ||
    value.includes('password') ||
    value.includes('token') ||
    (value.includes('access') && value.includes('key'))
  )
}

export function parseConfigScheme(raw?: string): ConfigScheme[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function parseConfigData(raw?: string): Record<string, string> {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function getEnumLabel(field: ConfigScheme, value: string): string {
  if (field.dataType === 'enums' && field.enums) {
    const option = field.enums.find((opt) => opt.value === value)
    return option ? option.label : value
  }
  return value
}

export interface PlatformVisual {
  icon: LucideIcon
  shortCode: string
}

export function getPlatformVisual(
  identifier: string,
  name: string
): PlatformVisual {
  const key = `${identifier} ${name}`.toLowerCase()

  if (key.includes('local')) {
    return { icon: HardDrive, shortCode: 'LOCAL' }
  }
  if (key.includes('minio') || key.includes('rustfs') || key.includes('ceph')) {
    return {
      icon: Server,
      shortCode: identifier.toUpperCase().slice(0, 12),
    }
  }
  if (
    key.includes('oss') ||
    key.includes('cos') ||
    key.includes('s3') ||
    key.includes('qiniu') ||
    key.includes('kodo') ||
    key.includes('obs') ||
    key.includes('r2') ||
    key.includes('cloud')
  ) {
    return {
      icon: Cloud,
      shortCode: identifier.toUpperCase().slice(0, 14),
    }
  }

  return {
    icon: Database,
    shortCode: (identifier || 'STORAGE').toUpperCase().slice(0, 14),
  }
}

const PREVIEW_FIELD_PRIORITY = [
  'bucket',
  'bucketname',
  'endpoint',
  'domain',
  'region',
  'basepath',
  'path',
  'host',
]

export interface CardPreviewField {
  identifier: string
  label: string
  value: string
}

/**
 * 提取最多 2 个高价值非敏感连接字段展示在存储卡片上（如 Bucket、Endpoint、Domain）
 */
export function extractCardPreviewFields(
  schemes: ConfigScheme[],
  configData: Record<string, string>
): CardPreviewField[] {
  const candidates = schemes
    .filter((field) => !isSensitiveField(field.identifier))
    .map((field) => {
      const rawValue = configData[field.identifier]
      const value = rawValue ? getEnumLabel(field, String(rawValue)).trim() : ''
      const idLower = field.identifier.toLowerCase()
      const priorityIndex = PREVIEW_FIELD_PRIORITY.findIndex((key) =>
        idLower.includes(key)
      )
      return {
        identifier: field.identifier,
        label: field.label,
        value,
        priority: priorityIndex === -1 ? 99 : priorityIndex,
      }
    })
    .filter((item) => Boolean(item.value))
    .sort((a, b) => a.priority - b.priority)

  return candidates.slice(0, 2).map(({ identifier, label, value }) => ({
    identifier,
    label,
    value,
  }))
}
