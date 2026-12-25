import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { StorageSetting } from '@/types/storage'
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  MoreVertical,
  Power,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  deleteStorageSetting,
  toggleStorageSetting,
  updateStorageSetting,
} from '@/api/storage'
import { usePermission } from '@/hooks/use-permission'
import { cn } from '@/lib/utils'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { copyTextToClipboard } from '@/utils/copy-to-clipboard'
import {
  extractCardPreviewFields,
  getEnumLabel,
  getPlatformVisual,
  isSensitiveField,
  parseConfigData,
  parseConfigScheme,
} from './storage-helpers'
import { StoragePlatformLogo } from './StoragePlatformLogo'

interface StorageSettingCardProps {
  setting: StorageSetting
  onRefresh: () => void
}

export function StorageSettingCard({
  setting,
  onRefresh,
}: StorageSettingCardProps) {
  const { t } = useTranslation('storage')
  const { t: tc } = useTranslation('common')
  const [viewModalOpen, setViewModalOpen] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [toggleDialogOpen, setToggleDialogOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [editFormData, setEditFormData] = useState<Record<string, string>>({})
  const [editRemark, setEditRemark] = useState('')
  const [editErrors, setEditErrors] = useState<Record<string, string>>({})
  const [visibleSecrets, setVisibleSecrets] = useState<Record<string, boolean>>({})
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [copiedConfig, setCopiedConfig] = useState(false)
  const { hasPermission } = usePermission()
  const canManageStorage = hasPermission('storage:manage')

  const isEnabled = setting.enabled === 1
  const schemes = parseConfigScheme(setting.storagePlatform.configScheme)
  const configData = parseConfigData(setting.configData)
  const previewFields = extractCardPreviewFields(schemes, configData)
  const visual = getPlatformVisual(
    setting.storagePlatform.identifier,
    setting.storagePlatform.name
  )

  const maskValue = (identifier: string, value: string): string => {
    const emptyLabel = t('card.notConfigured')
    if (isSensitiveField(identifier) && value) {
      return '••••••••'
    }
    return value || emptyLabel
  }

  const handleCopyConfig = async () => {
    const configText: string[] = [
      t('card.configHeader', { name: setting.storagePlatform.name }),
      '='.repeat(30),
    ]
    schemes.forEach((field) => {
      const rawValue = isSensitiveField(field.identifier)
        ? '****'
        : configData[field.identifier] || t('card.notConfigured')
      const displayValue = getEnumLabel(field, rawValue)
      configText.push(`${field.label}: ${displayValue}`)
    })
    configText.push(
      t('card.remarkLine', {
        remark: setting.remark || t('card.noRemark'),
      })
    )

    try {
      await copyTextToClipboard(configText.join('\n'))
      setCopiedConfig(true)
      setTimeout(() => setCopiedConfig(false), 2000)
      toast.success(t('card.copied'))
    } catch {
      toast.error(t('card.copyFailed'))
    }
  }

  const handleCopyField = async (identifier: string, value: string) => {
    try {
      await copyTextToClipboard(value)
      setCopiedField(identifier)
      setTimeout(() => setCopiedField(null), 2000)
      toast.success(t('card.copied'))
    } catch {
      toast.error(t('card.copyFailed'))
    }
  }

  const handleOpenEdit = () => {
    const initialData: Record<string, string> = {}
    schemes.forEach((field) => {
      initialData[field.identifier] = isSensitiveField(field.identifier)
        ? ''
        : configData[field.identifier] || ''
    })
    setEditFormData(initialData)
    setEditRemark(setting.remark || '')
    setEditErrors({})
    setVisibleSecrets({})
    setEditModalOpen(true)
  }

  const clearEditFieldError = (fieldName: string) => {
    if (editErrors[fieldName]) {
      setEditErrors((prev) => {
        const next = { ...prev }
        delete next[fieldName]
        return next
      })
    }
  }

  const validateEditForm = (): boolean => {
    const newErrors: Record<string, string> = {}
    schemes.forEach((field) => {
      if (
        field.validation.required &&
        !isSensitiveField(field.identifier) &&
        !editFormData[field.identifier]?.trim()
      ) {
        newErrors[field.identifier] = t('card.toastEnterField', {
          label: field.label,
        })
      }
    })
    setEditErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSaveEdit = async () => {
    if (!validateEditForm()) return
    setIsLoading(true)
    try {
      await updateStorageSetting({
        settingId: setting.id.toString(),
        platformIdentifier: setting.storagePlatform.identifier,
        configData: JSON.stringify(editFormData),
        remark: editRemark.trim(),
      })
      toast.success(t('card.saveOk'))
      onRefresh()
      setEditModalOpen(false)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async () => {
    setIsLoading(true)
    try {
      await deleteStorageSetting(setting.id)
      toast.success(t('card.deleteOk', { name: setting.storagePlatform.name }))
      onRefresh()
      setDeleteDialogOpen(false)
    } finally {
      setIsLoading(false)
    }
  }

  const handleToggle = async () => {
    const action = isEnabled ? 0 : 1
    setIsLoading(true)
    try {
      await toggleStorageSetting(setting.id.toString(), action)
      toast.success(
        action === 1
          ? t('card.enabledToast', { name: setting.storagePlatform.name })
          : t('card.disabledToast', { name: setting.storagePlatform.name })
      )
      setToggleDialogOpen(false)
      onRefresh()
    } finally {
      setIsLoading(false)
    }
  }

  const hasSensitiveFields = schemes.some((f) => isSensitiveField(f.identifier))

  return (
    <>
      <TooltipProvider delayDuration={200}>
        <li
          className={cn(
            'group flex flex-col justify-between rounded-2xl border bg-card p-5 transition-all',
            isEnabled
              ? 'border-brand/40 ring-1 ring-brand/15 shadow-[var(--cast-card)] hover:border-brand/55'
              : 'border-border/80 hover:border-[var(--stroke-strong)] hover:shadow-[var(--cast-card-hover)]'
          )}
        >
          {/* 顶部：平台图标 + 名称 + 状态 + 竖三点菜单 */}
          <div>
            <div className='flex items-start justify-between gap-3'>
              <div className='flex min-w-0 items-center gap-3'>
                <StoragePlatformLogo
                  identifier={setting.storagePlatform.identifier}
                  name={setting.storagePlatform.name}
                  size='md'
                  className={cn(isEnabled && 'border-brand/30')}
                />

                <div className='min-w-0'>
                  <div className='flex items-center gap-1.5'>
                    <h3 className='truncate text-[15px] font-semibold tracking-[-0.01em] text-foreground'>
                      {setting.storagePlatform.name}
                    </h3>
                    {setting.storagePlatform.link && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <a
                            href={setting.storagePlatform.link}
                            target='_blank'
                            rel='noopener noreferrer'
                            className='inline-flex shrink-0 rounded p-0.5 text-muted-foreground/80 transition-colors hover:text-foreground'
                            aria-label={t('card.docs')}
                          >
                            <ExternalLink className='size-3.5' />
                          </a>
                        </TooltipTrigger>
                        <TooltipContent>{t('card.docs')}</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                  <div className='mt-0.5 flex items-center gap-1.5'>
                    <span className='font-mono text-[11px] text-muted-foreground'>
                      {visual.shortCode}
                    </span>
                    {setting.remark && (
                      <>
                        <span className='text-border'>·</span>
                        <span className='truncate text-xs text-muted-foreground'>
                          {setting.remark}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className='flex shrink-0 items-center gap-1'>
                <Badge
                  variant='outline'
                  className={cn(
                    'gap-1.5 rounded-full border-transparent px-2.5 py-0.5 text-[11px] font-medium',
                    isEnabled
                      ? 'bg-success-soft text-success-text'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'size-1.5 rounded-full',
                      isEnabled ? 'bg-success' : 'bg-muted-foreground/50'
                    )}
                  />
                  {isEnabled ? t('card.statusOn') : t('card.statusOff')}
                </Badge>

                <DropdownMenu>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant='ghost'
                          size='icon'
                          className='size-7 text-muted-foreground hover:text-foreground'
                          aria-label={tc('more')}
                        >
                          <MoreVertical className='size-4' />
                        </Button>
                      </DropdownMenuTrigger>
                    </TooltipTrigger>
                    <TooltipContent>{tc('more')}</TooltipContent>
                  </Tooltip>
                  <DropdownMenuContent align='end' className='w-40'>
                    <DropdownMenuItem onClick={() => setViewModalOpen(true)}>
                      <Eye className='size-3.5' />
                      {t('card.view')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => void handleCopyConfig()}>
                      <Copy className='size-3.5' />
                      {t('card.copyConfig')}
                    </DropdownMenuItem>
                    {canManageStorage && (
                      <>
                        <DropdownMenuItem onClick={handleOpenEdit}>
                          <SlidersHorizontal className='size-3.5' />
                          {t('card.edit')}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className='text-destructive focus:text-destructive'
                          onClick={() => setDeleteDialogOpen(true)}
                        >
                          <Trash2 className='size-3.5' />
                          {t('card.delete')}
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* 描述 */}
            <p className='mt-3.5 line-clamp-2 min-h-[2.4rem] text-xs leading-relaxed text-muted-foreground'>
              {setting.storagePlatform.desc || t('card.noDesc')}
            </p>

            {/* 关键连接参数摘要 */}
            {previewFields.length > 0 && (
              <div className='mt-3.5 space-y-1.5 rounded-xl bg-muted/45 px-3 py-2.5'>
                {previewFields.map((field) => (
                  <div
                    key={field.identifier}
                    className='flex items-center justify-between gap-3 text-xs'
                  >
                    <span className='shrink-0 text-muted-foreground'>
                      {field.label}
                    </span>
                    <span
                      className='min-w-0 truncate font-mono text-[11.5px] text-foreground'
                      title={field.value}
                    >
                      {field.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 底部动作栏 */}
          <div className='mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3.5'>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className='cursor-default font-mono text-[11px] text-muted-foreground/80 tabular-nums'>
                  #{setting.id}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {t('card.configId')}: {setting.id}
              </TooltipContent>
            </Tooltip>

            <div className='flex items-center gap-1.5'>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant='ghost'
                    size='icon'
                    className='size-8 text-muted-foreground hover:text-foreground'
                    onClick={() => setViewModalOpen(true)}
                    aria-label={t('card.view')}
                  >
                    <Eye className='size-4' />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t('card.view')}</TooltipContent>
              </Tooltip>

              {canManageStorage && (
                <Button
                  variant={isEnabled ? 'outline' : 'default'}
                  size='sm'
                  onClick={() => setToggleDialogOpen(true)}
                  disabled={isLoading}
                  className='h-8 gap-1.5 px-3 text-xs'
                >
                  <Power className='size-3.5' />
                  {isEnabled ? t('card.disable') : t('card.enable')}
                </Button>
              )}
            </div>
          </div>
        </li>
      </TooltipProvider>

      {/* 查看详情弹窗 */}
      <Dialog open={viewModalOpen} onOpenChange={setViewModalOpen}>
        <DialogContent className='sm:max-w-[540px]'>
          <DialogHeader>
            <div className='flex items-center gap-3'>
              <StoragePlatformLogo
                identifier={setting.storagePlatform.identifier}
                name={setting.storagePlatform.name}
                size='md'
              />
              <div className='min-w-0'>
                <div className='flex items-center gap-2'>
                  <DialogTitle className='truncate'>
                    {setting.storagePlatform.name}
                  </DialogTitle>
                  <Badge
                    variant='outline'
                    className={cn(
                      'gap-1 rounded-full border-transparent px-2 py-0.5 text-[11px]',
                      isEnabled
                        ? 'bg-success-soft text-success-text'
                        : 'bg-muted text-muted-foreground'
                    )}
                  >
                    <span
                      className={cn(
                        'size-1.5 rounded-full',
                        isEnabled ? 'bg-success' : 'bg-muted-foreground/50'
                      )}
                    />
                    {isEnabled ? t('card.statusOn') : t('card.statusOff')}
                  </Badge>
                </div>
                <DialogDescription className='mt-0.5 font-mono text-xs'>
                  {setting.storagePlatform.identifier} · #{setting.id}
                  {setting.remark ? ` · ${setting.remark}` : ''}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className='divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-muted/25'>
            {schemes.map((field) => {
              const displayValue = maskValue(
                field.identifier,
                getEnumLabel(field, configData[field.identifier] || '')
              )
              const sensitive = isSensitiveField(field.identifier)
              return (
                <div
                  key={field.identifier}
                  className='flex items-center justify-between gap-4 px-4 py-3'
                >
                  <div className='min-w-0 flex-1'>
                    <div className='text-xs text-muted-foreground'>
                      {field.label}
                    </div>
                    <div className='mt-0.5 break-all font-mono text-compact text-foreground'>
                      {displayValue}
                    </div>
                  </div>
                  {!sensitive && configData[field.identifier] && (
                    <Button
                      variant='ghost'
                      size='icon'
                      className='size-7 shrink-0 text-muted-foreground hover:text-foreground'
                      onClick={() =>
                        void handleCopyField(
                          field.identifier,
                          configData[field.identifier]
                        )
                      }
                    >
                      {copiedField === field.identifier ? (
                        <Check className='size-3.5 text-success' />
                      ) : (
                        <Copy className='size-3.5' />
                      )}
                    </Button>
                  )}
                </div>
              )
            })}
            <div className='px-4 py-3'>
              <div className='text-xs text-muted-foreground'>
                {t('card.remarkField')}
              </div>
              <div className='mt-0.5 break-all text-compact text-foreground'>
                {setting.remark || t('card.noRemark')}
              </div>
            </div>
          </div>

          <DialogFooter className='gap-2 sm:justify-between'>
            <Button
              variant='outline'
              size='sm'
              onClick={() => void handleCopyConfig()}
            >
              {copiedConfig ? (
                <>
                  <Check className='size-3.5 text-success' />
                  {t('card.copiedBtn')}
                </>
              ) : (
                <>
                  <Copy className='size-3.5' />
                  {t('card.copyConfig')}
                </>
              )}
            </Button>
            <div className='flex items-center gap-2'>
              {canManageStorage && (
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => {
                    setViewModalOpen(false)
                    handleOpenEdit()
                  }}
                >
                  <SlidersHorizontal className='size-3.5' />
                  {t('card.edit')}
                </Button>
              )}
              <DialogClose asChild>
                <Button size='sm'>{t('card.close')}</Button>
              </DialogClose>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 编辑配置弹窗 */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-xl'>
          <DialogHeader>
            <div className='flex items-center gap-3'>
              <StoragePlatformLogo
                identifier={setting.storagePlatform.identifier}
                name={setting.storagePlatform.name}
                size='sm'
              />
              <div>
                <DialogTitle>{t('card.editTitle')}</DialogTitle>
                <DialogDescription className='mt-0.5 text-xs'>
                  {setting.storagePlatform.name} ·{' '}
                  <span className='font-mono'>
                    {setting.storagePlatform.identifier}
                  </span>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className='space-y-4'>
            {hasSensitiveFields && (
              <div className='flex items-start gap-2 rounded-xl bg-muted/55 px-3.5 py-2.5 text-xs text-muted-foreground'>
                <Info className='mt-0.5 size-3.5 shrink-0 text-brand' />
                <span>{t('card.editSecretHint')}</span>
              </div>
            )}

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
                      htmlFor={`edit-${field.identifier}`}
                      className='text-xs font-medium'
                    >
                      {field.validation.required && !sensitive && (
                        <span className='mr-0.5 text-danger'>*</span>
                      )}
                      {field.label}
                    </Label>
                    {field.dataType === 'enums' && field.enums ? (
                      <Select
                        value={editFormData[field.identifier] || ''}
                        onValueChange={(value) => {
                          setEditFormData({
                            ...editFormData,
                            [field.identifier]: value,
                          })
                          clearEditFieldError(field.identifier)
                        }}
                      >
                        <SelectTrigger
                          className={cn(
                            'w-full',
                            editErrors[field.identifier] && 'border-danger'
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
                          id={`edit-${field.identifier}`}
                          type={
                            sensitive && !showSecret ? 'password' : 'text'
                          }
                          value={editFormData[field.identifier] || ''}
                          onChange={(e) => {
                            setEditFormData({
                              ...editFormData,
                              [field.identifier]: e.target.value,
                            })
                            clearEditFieldError(field.identifier)
                          }}
                          placeholder={
                            sensitive
                              ? '••••••••'
                              : t('addModal.fieldPh', { label: field.label })
                          }
                          className={cn(
                            sensitive && 'pr-9',
                            editErrors[field.identifier] && 'border-danger'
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
                    {editErrors[field.identifier] && (
                      <div className='flex items-center gap-1 text-xs text-danger'>
                        <AlertCircle className='size-3' />
                        <span>{editErrors[field.identifier]}</span>
                      </div>
                    )}
                  </div>
                )
              })}

              <div className='space-y-1.5 sm:col-span-2'>
                <Label htmlFor='edit-remark' className='text-xs font-medium'>
                  {t('card.remarkField')}
                </Label>
                <Input
                  id='edit-remark'
                  value={editRemark}
                  onChange={(e) => setEditRemark(e.target.value)}
                  placeholder={t('card.editRemarkPh')}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant='outline' disabled={isLoading}>
                {t('card.cancel')}
              </Button>
            </DialogClose>
            <Button
              onClick={handleSaveEdit}
              disabled={
                isLoading ||
                !schemes.every((field) =>
                  field.validation.required
                    ? isSensitiveField(field.identifier) ||
                      editFormData[field.identifier]?.trim()
                    : true
                )
              }
            >
              {isLoading ? t('addModal.saving') : t('addModal.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除确认弹窗 */}
      <ConfirmDialog
        destructive
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        handleConfirm={handleDelete}
        isLoading={isLoading}
        title={t('card.deleteTitle')}
        desc={t('card.deleteDesc', { name: setting.storagePlatform.name })}
        confirmText={isLoading ? t('card.deleting') : t('card.confirmDelete')}
        cancelBtnText={t('card.cancel')}
      />

      {/* 启用/停用确认弹窗 */}
      <ConfirmDialog
        open={toggleDialogOpen}
        onOpenChange={setToggleDialogOpen}
        handleConfirm={handleToggle}
        isLoading={isLoading}
        title={
          isEnabled
            ? t('card.toggleDisableTitle')
            : t('card.toggleEnableTitle')
        }
        desc={
          isEnabled
            ? t('card.toggleDisableDesc')
            : t('card.toggleEnableDesc', {
                name: setting.storagePlatform.name,
              })
        }
        confirmText={
          isLoading
            ? t('card.processing')
            : t('card.confirmToggle', {
                action: isEnabled ? t('card.disable') : t('card.enable'),
              })
        }
        cancelBtnText={t('card.cancel')}
      />
    </>
  )
}
