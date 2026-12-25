import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { copyTextToClipboard } from '@/utils/copy-to-clipboard'
import { workspaceApi } from '@/api/workspace'
import { useWorkspaceStore } from '@/store/workspace'
import { useAuth } from '@/contexts/auth-context'
import { usePermission } from '@/hooks/use-permission'
import {
  SettingsPageDescription,
  SettingsPageTitle,
} from '../components/settings-page-header'
import { SettingsBlock } from '../components/settings-row'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

export function SettingsWorkspace() {
  const { t } = useTranslation('settings')
  const navigate = useNavigate()
  const { loadWorkspaces, activateWorkspace, user } = useAuth()
  const { isAdmin } = usePermission()
  const workspaces = useWorkspaceStore((s) => s.workspaces)
  const currentWorkspaceId = useWorkspaceStore((s) => s.currentWorkspaceId)
  const currentWorkspace = workspaces.find((w) => w.id === currentWorkspaceId)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [copiedDav, setCopiedDav] = useState(false)

  const isOwner = currentWorkspace?.ownerId === user?.id
  const webdavUrl = currentWorkspace
    ? `${window.location.origin}/dav/${currentWorkspace.slug}/`
    : ''

  const handleCopyWebdavUrl = async () => {
    if (!webdavUrl) return
    try {
      await copyTextToClipboard(webdavUrl)
      setCopiedDav(true)
      toast.success('WebDAV 挂载地址已复制')
      setTimeout(() => setCopiedDav(false), 2000)
    } catch {
      toast.error('复制失败，请手动复制')
    }
  }

  useEffect(() => {
    if (currentWorkspace) {
      setName(currentWorkspace.name)
      setDescription(currentWorkspace.description || '')
    }
  }, [currentWorkspace])

  const saveIfChanged = async () => {
    if (!currentWorkspace || !isAdmin) return
    const trimmedName = name.trim()
    if (!trimmedName) {
      toast.error(t('workspace.nameRequired'))
      return
    }
    const trimmedDesc = description.trim()
    const prevDesc = (currentWorkspace.description ?? '').trim()
    if (
      trimmedName === currentWorkspace.name &&
      trimmedDesc === prevDesc
    ) {
      return
    }
    setSaving(true)
    try {
      await workspaceApi.update({
        name: trimmedName,
        description: trimmedDesc || undefined,
      })
      toast.success(t('workspace.saved'))
      await loadWorkspaces()
      if (currentWorkspaceId) {
        await activateWorkspace(currentWorkspaceId)
      }
    } catch (err: any) {
      if (!err?.handled) toast.error(t('workspace.updateFailed'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await workspaceApi.delete()
      toast.success(t('workspace.deleted'))
      setDeleteOpen(false)
      await loadWorkspaces()
      const remaining = useWorkspaceStore.getState().workspaces
      if (remaining.length === 0) {
        navigate('/workspace/new')
      } else {
        navigate(`/w/${remaining[0].slug}/`)
      }
    } catch (err: any) {
      if (!err?.handled) toast.error(t('workspace.deleteFailed'))
    } finally {
      setDeleting(false)
    }
  }

  if (!currentWorkspace) {
    return null
  }

  return (
    <div className='flex h-full flex-col'>
      {/* 顶部标题栏 */}
      <div>
        <div className='flex w-full flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-3'>
          <div className='min-w-0'>
            <SettingsPageTitle>{t('workspace.pageTitle')}</SettingsPageTitle>
            <SettingsPageDescription>
              {t('workspace.pageDescription')}
            </SettingsPageDescription>
          </div>
        </div>
      </div>

      <div className='flex-1 overflow-auto'>
        <div className='w-full px-6 pt-2 pb-6'>
          <div className='flex flex-col gap-8 rounded-2xl border border-border/80 bg-card p-6 shadow-[var(--cast-card)]'>
        {/* 二级标题 → 分割线 → 内容 */}
        <section className='min-w-0'>
          <div className='border-b border-border/70 pb-2'>
            <h3 className='text-[15px] font-semibold tracking-[-0.01em] text-foreground'>
              {t('workspace.sectionSettings')}
            </h3>
          </div>
          <div className='pt-4'>
            <SettingsBlock
              className='py-0'
              label={t('workspace.name')}
              description={t('workspace.nameDesc')}
            >
              <Input
                id='ws-name'
                value={name}
                maxLength={65}
                placeholder={t('workspace.namePlaceholder')}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => {
                  void saveIfChanged()
                }}
                disabled={saving || !isAdmin}
                required
                className='max-w-md font-normal'
              />
              {saving && (
                <p className='text-sm text-muted-foreground pt-1'>
                  {t('workspace.saving')}
                </p>
              )}
            </SettingsBlock>

            <SettingsBlock
              className='py-0 pt-6'
              label={t('workspace.slug')}
              description={t('workspace.slugDesc')}
            >
              <Input
                value={currentWorkspace.slug}
                disabled
                readOnly
                className='max-w-md font-mono text-sm'
              />
            </SettingsBlock>

            <SettingsBlock
              className='py-0 pt-6'
              label={t('workspace.description')}
              description={t('workspace.descriptionDesc')}
            >
              <Textarea
                id='ws-desc'
                value={description}
                placeholder={t('workspace.descriptionPlaceholder')}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={() => {
                  void saveIfChanged()
                }}
                disabled={saving || !isAdmin}
                rows={4}
                className='max-w-xl min-h-[96px] resize-y'
              />
            </SettingsBlock>
          </div>
        </section>

        {/* WebDAV 挂载接入 */}
        <section className='min-w-0'>
          <div className='border-b border-border/70 pb-2'>
            <h3 className='text-[15px] font-semibold tracking-[-0.01em] text-foreground'>
              WebDAV 挂载接入
            </h3>
          </div>
          <div className='pt-4'>
            <SettingsBlock
              className='py-0'
              label='工作空间 WebDAV 地址'
              description='支持 macOS 访达（⌘K）、Windows 映射网络驱动器、RaiDrive、Cyberduck 等标准 WebDAV 客户端直连挂载。'
            >
              <div className='flex max-w-xl items-center gap-2'>
                <Input
                  value={webdavUrl}
                  readOnly
                  className='font-mono text-xs bg-muted/40'
                />
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  className='h-8.5 shrink-0 gap-1.5 px-3'
                  onClick={() => void handleCopyWebdavUrl()}
                >
                  {copiedDav ? (
                    <Check className='size-3.5 text-success' />
                  ) : (
                    <Copy className='size-3.5' />
                  )}
                  {copiedDav ? '已复制' : '复制地址'}
                </Button>
              </div>
              <p className='pt-2 text-xs text-muted-foreground'>
                认证方式：HTTP Basic Auth，账号请使用当前登录用户名（
                <span className='font-mono text-foreground'>
                  {user?.username || user?.email || '当前账号'}
                </span>
                ）或邮箱，密码为当前账户密码。
              </p>
            </SettingsBlock>
          </div>
        </section>

        {isOwner && (
          <section className='min-w-0'>
            <div className='border-b border-border/70 pb-2'>
              <h3 className='text-[15px] font-semibold tracking-[-0.01em] text-foreground'>
                {t('workspace.dangerZone')}
              </h3>
            </div>
            <div className='pt-4'>
              <div className='flex items-start justify-between gap-8'>
                <div className='min-w-0 flex-1 space-y-0.5'>
                  <p className='text-sm font-medium leading-snug text-foreground'>
                    {t('workspace.deleteTitle')}
                  </p>
                  <p className='text-xs text-muted-foreground leading-relaxed'>
                    {t('workspace.deleteDesc')}
                  </p>
                </div>
                <Button
                  type='button'
                  variant='destructive'
                  size='sm'
                  className='shrink-0'
                  onClick={() => setDeleteOpen(true)}
                >
                  {t('workspace.deleteButton')}
                </Button>
              </div>
            </div>

            <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {t('workspace.confirmDeleteTitle')}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {t('workspace.confirmDeleteDesc', {
                        name: currentWorkspace.name,
                      })}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <div className='py-2'>
                    <Input
                      placeholder={currentWorkspace.name}
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                    />
                  </div>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={deleting}>
                      {t('workspace.cancel')}
                    </AlertDialogCancel>
                    <AlertDialogAction
                      className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
                      disabled={
                        deleting || deleteConfirmText !== currentWorkspace.name
                      }
                      onClick={handleDelete}
                    >
                      {deleting
                        ? t('workspace.deleting')
                        : t('workspace.confirmDelete')}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
          </section>
        )}
          </div>
        </div>
      </div>
    </div>
  )
}
