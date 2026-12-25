import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import type { ConfigScheme } from '@/types/storage'
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Tag,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  addStorageSetting,
  getStoragePlatforms,
  getUserStorageSettings,
} from '@/api/storage'
import { cn } from '@/lib/utils'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  getPlatformVisual,
  isSensitiveField,
  parseConfigScheme,
} from './storage-helpers'
import { StoragePlatformLogo } from './StoragePlatformLogo'

interface AddStorageModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function AddStorageModal({
  open,
  onOpenChange,
  onSuccess,
}: AddStorageModalProps) {
  const { t } = useTranslation('storage')
  const { slug } = useParams<{ slug: string }>()
  const [selectedPlatformId, setSelectedPlatformId] = useState<string>('')
  const [formData, setFormData] = useState<Record<string, string>>({})
  const [remark, setRemark] = useState('')
  const [schemes, setSchemes] = useState<ConfigScheme[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [visibleSecrets, setVisibleSecrets] = useState<Record<string, boolean>>({})

  const { data: platforms = [], isLoading: platformsLoading } = useQuery({
    queryKey: ['storagePlatforms'],
    queryFn: getStoragePlatforms,
    staleTime: 60_000,
    enabled: open,
  })

  const { data: userSettings = [] } = useQuery({
    queryKey: ['userStorageSettings', slug],
    queryFn: getUserStorageSettings,
    staleTime: 30_000,
    enabled: open,
  })

  const configuredCountByIdentifier = userSettings.reduce<Record<string, number>>(
    (acc, item) => {
      const id = item.storagePlatform.identifier
      acc[id] = (acc[id] || 0) + 1
      return acc
    },
    {}
  )

  const selectedPlatform = platforms.find(
    (p) => p.id.toString() === selectedPlatformId
  )
  const hasSamePlatform =
    selectedPlatform &&
    (configuredCountByIdentifier[selectedPlatform.identifier] || 0) > 0

  useEffect(() => {
    if (selectedPlatform) {
      const parsedSchemes = parseConfigScheme(selectedPlatform.configScheme)
      if (parsedSchemes.length === 0 && selectedPlatform.configScheme) {
        toast.error(t('addModal.toastSchemeError'))
      }
      setSchemes(parsedSchemes)
      const initialData: Record<string, string> = {}
      parsedSchemes.forEach((field) => {
        initialData[field.identifier] = ''
      })
      setFormData(initialData)
      setErrors({})
      setVisibleSecrets({})
    } else {
      setSchemes([])
      setFormData({})
      setErrors({})
      setVisibleSecrets({})
    }
  }, [selectedPlatform, t])

  const resetForm = () => {
    setSelectedPlatformId('')
    setFormData({})
    setRemark('')
    setSchemes([])
    setErrors({})
    setVisibleSecrets({})
  }

  useEffect(() => {
    if (!open) {
      const timer = setTimeout(resetForm, 250)
      return () => clearTimeout(timer)
    }
  }, [open])

  const clearFieldError = (fieldName: string) => {
    if (errors[fieldName]) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next[fieldName]
        return next
      })
    }
  }

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {}

    if (!selectedPlatformId) {
      newErrors.platform = t('addModal.toastSelectPlatform')
    }

    schemes.forEach((field) => {
      if (field.validation.required && !formData[field.identifier]?.trim()) {
        newErrors[field.identifier] = t('addModal.toastEnterField', {
          label: field.label,
        })
      }
    })

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!validateForm()) return

    setIsSubmitting(true)
    try {
      await addStorageSetting({
        platformIdentifier: selectedPlatform!.identifier,
        configData: JSON.stringify(formData),
        remark: remark.trim(),
      })
      toast.success(t('addModal.toastSuccess'))
      onSuccess()
      onOpenChange(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{t('addModal.title')}</DialogTitle>
          <DialogDescription className='text-xs'>
            {t('addModal.subtitle')}
          </DialogDescription>
        </DialogHeader>

        {!selectedPlatform ? (
          /* 第一步：可视化平台选择网格 */
          <div className='space-y-3'>
            <Label className='text-xs font-medium text-muted-foreground'>
              {t('addModal.selectPlatform')}
            </Label>

            {platformsLoading ? (
              <div className='flex h-44 items-center justify-center gap-2 text-sm text-muted-foreground'>
                <Loader2 className='size-4 animate-spin' />
                <span>{t('addModal.loading')}</span>
              </div>
            ) : (
              <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2'>
                {platforms.map((platform) => {
                  const visual = getPlatformVisual(
                    platform.identifier,
                    platform.name
                  )
                  const count =
                    configuredCountByIdentifier[platform.identifier] || 0

                  return (
                    <button
                      key={platform.id}
                      type='button'
                      onClick={() => setSelectedPlatformId(platform.id.toString())}
                      className='group flex items-start gap-3 rounded-xl border border-border/80 bg-card p-3.5 text-left transition-all hover:border-brand/50 hover:bg-brand-soft/30'
                    >
                      <StoragePlatformLogo
                        identifier={platform.identifier}
                        name={platform.name}
                        size='sm'
                      />
                      <div className='min-w-0 flex-1'>
                        <div className='flex items-center justify-between gap-2'>
                          <span className='truncate text-sm font-semibold text-foreground'>
                            {platform.name}
                          </span>
                          {count > 0 && (
                            <Badge
                              variant='secondary'
                              className='shrink-0 rounded-full px-2 py-0 text-[10.5px] font-medium'
                            >
                              <Check className='mr-0.5 size-2.5' />
                              {t('addModal.configuredBadge', { count })}
                            </Badge>
                          )}
                        </div>
                        <div className='mt-0.5 font-mono text-[11px] text-muted-foreground'>
                          {visual.shortCode}
                        </div>
                        {platform.desc && (
                          <p className='mt-1 line-clamp-1 text-xs text-muted-foreground'>
                            {platform.desc}
                          </p>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        ) : (
          /* 第二步：所选平台凭证表单 */
          <div className='space-y-4'>
            {/* 已选平台摘要栏 */}
            <div className='flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/35 px-3.5 py-2.5'>
              <div className='flex min-w-0 items-center gap-3'>
                <StoragePlatformLogo
                  identifier={selectedPlatform.identifier}
                  name={selectedPlatform.name}
                  size='sm'
                />
                <div className='min-w-0'>
                  <div className='truncate text-sm font-semibold text-foreground'>
                    {selectedPlatform.name}
                  </div>
                  <div className='truncate font-mono text-[11px] text-muted-foreground'>
                    {selectedPlatform.identifier}
                  </div>
                </div>
              </div>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                className='h-8 shrink-0 gap-1 text-xs text-muted-foreground hover:text-foreground'
                onClick={() => setSelectedPlatformId('')}
              >
                <ArrowLeft className='size-3.5' />
                {t('addModal.changePlatform')}
              </Button>
            </div>

            {hasSamePlatform && (
              <Alert className='py-2.5'>
                <Info className='size-4' />
                <AlertDescription className='text-xs'>
                  {t('addModal.duplicateWarn', {
                    name: selectedPlatform.name,
                  })}
                </AlertDescription>
              </Alert>
            )}

            {/* 配置字段网格 */}
            <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
              {schemes.map((field) => {
                const sensitive = isSensitiveField(field.identifier)
                const showSecret = !!visibleSecrets[field.identifier]
                const isWide =
                  field.identifier.toLowerCase().includes('endpoint') ||
                  field.identifier.toLowerCase().includes('domain') ||
                  field.identifier.toLowerCase().includes('path')

                return (
                  <div
                    key={field.identifier}
                    className={cn('space-y-1.5', isWide && 'sm:col-span-2')}
                  >
                    <Label
                      htmlFor={field.identifier}
                      className='text-xs font-medium'
                    >
                      {field.validation.required && (
                        <span className='mr-0.5 text-danger'>*</span>
                      )}
                      {field.label}
                    </Label>

                    {field.dataType === 'enums' && field.enums ? (
                      <Select
                        value={formData[field.identifier] || ''}
                        onValueChange={(value) => {
                          setFormData({
                            ...formData,
                            [field.identifier]: value,
                          })
                          clearFieldError(field.identifier)
                        }}
                      >
                        <SelectTrigger
                          className={cn(
                            'w-full',
                            errors[field.identifier] && 'border-danger'
                          )}
                        >
                          <SelectValue
                            placeholder={t('addModal.fieldPh', {
                              label: field.label,
                            })}
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {field.enums.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <div className='relative'>
                        <Input
                          id={field.identifier}
                          type={
                            sensitive && !showSecret ? 'password' : 'text'
                          }
                          value={formData[field.identifier] || ''}
                          onChange={(e) => {
                            setFormData({
                              ...formData,
                              [field.identifier]: e.target.value,
                            })
                            clearFieldError(field.identifier)
                          }}
                          placeholder={t('addModal.fieldPh', {
                            label: field.label,
                          })}
                          className={cn(
                            sensitive && 'pr-9',
                            errors[field.identifier] && 'border-danger'
                          )}
                        />
                        {sensitive && (
                          <button
                            type='button'
                            tabIndex={-1}
                            onClick={() =>
                              setVisibleSecrets((prev) => ({
                                ...prev,
                                [field.identifier]: !prev[field.identifier],
                              }))
                            }
                            className='absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground'
                          >
                            {showSecret ? (
                              <EyeOff className='size-3.5' />
                            ) : (
                              <Eye className='size-3.5' />
                            )}
                          </button>
                        )}
                      </div>
                    )}

                    {errors[field.identifier] && (
                      <div className='flex items-center gap-1 text-xs text-danger'>
                        <AlertCircle className='size-3' />
                        <span>{errors[field.identifier]}</span>
                      </div>
                    )}
                  </div>
                )
              })}

              {/* 备注 */}
              <div className='space-y-1.5 sm:col-span-2'>
                <Label htmlFor='remark' className='text-xs font-medium'>
                  {t('addModal.remarkLabel')}
                </Label>
                <div className='relative'>
                  <Tag className='pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground' />
                  <Input
                    id='remark'
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    placeholder={t('addModal.remarkPh')}
                    className='pl-9'
                  />
                </div>
                <p className='text-xs text-muted-foreground'>
                  {t('addModal.remarkHint')}
                </p>
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button variant='outline' disabled={isSubmitting}>
              {t('addModal.cancel')}
            </Button>
          </DialogClose>
          {selectedPlatform && (
            <Button
              onClick={handleSubmit}
              disabled={
                isSubmitting ||
                !schemes.every((field) =>
                  field.validation.required
                    ? formData[field.identifier]?.trim()
                    : true
                )
              }
            >
              {isSubmitting ? t('addModal.saving') : t('addModal.save')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
