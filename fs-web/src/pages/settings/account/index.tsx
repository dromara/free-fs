import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Copy, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/auth-context'
import { userApi } from '@/api/user'
import { getAvatarFallback } from '@/utils/avatar'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  EmailChangeForm,
  PasswordChangeForm,
} from '@/pages/settings/profile/account-forms'
import { AppearanceForm } from '@/pages/settings/appearance/appearance-form'
import { TransferForm } from '@/pages/settings/transfer/transfer-form'

type AccountTab = 'account' | 'appearance' | 'transfer'

function formatDateTime(value: string | undefined, locale: string, dateOnly = false) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  if (dateOnly) {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'zh-CN', {
      year: 'numeric',
      month: locale === 'en' ? 'short' : 'long',
      day: 'numeric',
    }).format(date)
  }
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'zh-CN', {
    year: 'numeric',
    month: locale === 'en' ? 'short' : 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export default function AccountSettingsPage() {
  const { t, i18n } = useTranslation('settings')
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, updateUser, logout } = useAuth()

  const tabParam = searchParams.get('tab')
  const activeTab: AccountTab =
    tabParam === 'appearance'
      ? 'appearance'
      : tabParam === 'transfer'
        ? 'transfer'
        : 'account'

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [copiedId, setCopiedId] = useState(false)
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)

  // Single-layer modal states (no modal-on-modal nesting)
  const [nicknameOpen, setNicknameOpen] = useState(false)
  const [nicknameDraft, setNicknameDraft] = useState('')
  const [isSavingNickname, setIsSavingNickname] = useState(false)

  const [emailDialogOpen, setEmailDialogOpen] = useState(false)
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)

  const locale = i18n.language?.startsWith('en') ? 'en' : 'zh'
  const hasPassword = user?.isSetPassword !== false
  const displayName = user?.nickname || user?.username || ''
  const avatarFallback = getAvatarFallback(displayName)

  const setTab = (next: AccountTab) => {
    const params = new URLSearchParams(searchParams)
    if (next === 'account') {
      params.delete('tab')
    } else {
      params.set('tab', next)
    }
    setSearchParams(params, { replace: true })
  }

  const handleCopyUserId = async () => {
    if (!user?.id) return
    try {
      await navigator.clipboard.writeText(user.id)
      setCopiedId(true)
      toast.success(t('profile.copied'))
      window.setTimeout(() => setCopiedId(false), 1600)
    } catch {
      toast.error(t('profile.copyFailed'))
    }
  }

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      toast.error(t('profile.imageOnly'))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t('profile.imageTooLarge'))
      return
    }

    setIsUploadingAvatar(true)
    try {
      await userApi.uploadAvatar(file)
      const fresh = await userApi.getUserInfo()
      if (fresh) updateUser(fresh)
      toast.success(t('profile.avatarUpdated'))
    } catch (error: any) {
      if (!error?.handled) {
        toast.error(t('profile.uploadFailed'))
      }
    } finally {
      setIsUploadingAvatar(false)
    }
  }

  const openNicknameDialog = () => {
    setNicknameDraft(user?.nickname ?? '')
    setNicknameOpen(true)
  }

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = nicknameDraft.trim()
    if (trimmed.length < 2) {
      toast.error(t('profile.validation.nicknameMin'))
      return
    }
    if (trimmed.length > 20) {
      toast.error(t('profile.validation.nicknameMax'))
      return
    }
    if (trimmed === (user?.nickname ?? '').trim()) {
      setNicknameOpen(false)
      return
    }

    setIsSavingNickname(true)
    try {
      await userApi.updateUserInfo({ nickname: trimmed })
      const fresh = await userApi.getUserInfo()
      if (fresh) updateUser(fresh)
      toast.success(t('profile.saved'))
      setNicknameOpen(false)
    } catch (error: any) {
      if (!error?.handled) {
        toast.error(t('profile.saveFailed'))
      }
    } finally {
      setIsSavingNickname(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const registeredDate = formatDateTime(user?.createdAt, locale, true)
  const lastLoginDate = formatDateTime(user?.lastLoginAt, locale, false)

  return (
    <div className='flex h-full min-h-0 flex-1 flex-col overflow-y-auto'>
      <div className='mx-auto w-full max-w-3xl px-4 py-7 sm:px-6'>
        {/* Page Header */}
        <div className='mb-6 flex flex-wrap items-end justify-between gap-4'>
          <div>
            <h1 className='text-xl font-semibold tracking-tight text-foreground'>
              {t('accountPage.title')}
            </h1>
            <p className='mt-1 text-compact text-muted-foreground'>
              {t('accountPage.subtitle')}
            </p>
          </div>

          {/* Segmented Tab Switcher */}
          <div
            role='tablist'
            className='inline-flex h-8 items-center rounded-full border border-border/80 bg-muted/60 p-0.5'
          >
            <button
              type='button'
              role='tab'
              aria-selected={activeTab === 'account'}
              onClick={() => setTab('account')}
              className={cn(
                'h-7 rounded-full px-3.5 text-xs font-medium transition-colors',
                activeTab === 'account'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t('accountPage.tabAccount')}
            </button>
            <button
              type='button'
              role='tab'
              aria-selected={activeTab === 'appearance'}
              onClick={() => setTab('appearance')}
              className={cn(
                'h-7 rounded-full px-3.5 text-xs font-medium transition-colors',
                activeTab === 'appearance'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t('accountPage.tabAppearance')}
            </button>
            <button
              type='button'
              role='tab'
              aria-selected={activeTab === 'transfer'}
              onClick={() => setTab('transfer')}
              className={cn(
                'h-7 rounded-full px-3.5 text-xs font-medium transition-colors',
                activeTab === 'transfer'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t('accountPage.tabTransfer')}
            </button>
          </div>
        </div>

        {activeTab === 'account' ? (
          <div className='space-y-5'>
            {/* Card 1: 个人信息 */}
            <section className='overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[var(--cast-card)]'>
              <div className='px-6 py-4'>
                <h2 className='text-[15px] font-semibold text-foreground'>
                  {t('accountPage.sectionProfile')}
                </h2>
              </div>

              <div className='divide-y divide-border/60 border-t border-border/60'>
                {/* Avatar + Nickname + User ID + Actions */}
                <div className='flex flex-wrap items-center justify-between gap-4 px-6 py-5'>
                  <div className='flex min-w-0 items-center gap-4'>
                    <div className='relative shrink-0'>
                      <Avatar className='size-12 rounded-xl border border-border/80 bg-brand-soft'>
                        <AvatarImage src={user?.avatar} alt={displayName} />
                        <AvatarFallback className='rounded-xl bg-brand-soft text-base font-semibold text-brand-text'>
                          {avatarFallback}
                        </AvatarFallback>
                      </Avatar>
                      {isUploadingAvatar && (
                        <div className='absolute inset-0 flex items-center justify-center rounded-xl bg-background/70'>
                          <Loader2 className='size-4 animate-spin text-brand' />
                        </div>
                      )}
                    </div>

                    <div className='min-w-0'>
                      <div className='truncate text-[15px] font-semibold text-foreground'>
                        {displayName || '—'}
                      </div>
                      <div className='mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground'>
                        {user?.id && (
                          <span className='inline-flex items-center gap-1.5'>
                            <span>{t('profile.userIdLabel')}</span>
                            <code className='font-mono text-[12px] text-foreground/80'>
                              {user.id}
                            </code>
                            <button
                              type='button'
                              onClick={handleCopyUserId}
                              aria-label={t('accountPage.copyUserId')}
                              className='inline-flex size-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
                            >
                              {copiedId ? (
                                <Check className='size-3.5 text-emerald-600 dark:text-emerald-400' />
                              ) : (
                                <Copy className='size-3.5' />
                              )}
                            </button>
                          </span>
                        )}
                        {registeredDate && (
                          <span>
                            {t('accountPage.registeredAt', {
                              date: registeredDate,
                            })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className='flex shrink-0 items-center gap-2'>
                    <input
                      ref={fileInputRef}
                      type='file'
                      accept='image/*'
                      className='hidden'
                      onChange={handleAvatarChange}
                    />
                    <Button
                      type='button'
                      variant='outline'
                      size='sm'
                      disabled={isUploadingAvatar}
                      onClick={() => fileInputRef.current?.click()}
                      className='h-8 rounded-full px-3.5 text-xs font-medium'
                    >
                      {t('accountPage.changeAvatar')}
                    </Button>
                    <Button
                      type='button'
                      variant='outline'
                      size='sm'
                      onClick={openNicknameDialog}
                      className='h-8 rounded-full px-3.5 text-xs font-medium'
                    >
                      {t('accountPage.changeNickname')}
                    </Button>
                  </div>
                </div>

                {/* Username Row */}
                <div className='flex items-center justify-between gap-4 px-6 py-4'>
                  <div className='min-w-0'>
                    <div className='text-compact font-medium text-foreground'>
                      {t('accountPage.loginUsername')}
                    </div>
                    <div className='mt-0.5 font-mono text-xs text-muted-foreground'>
                      {user?.username ? `@${user.username}` : '—'}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Card 2: 登录安全与会话 */}
            <section className='overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[var(--cast-card)]'>
              <div className='px-6 py-4'>
                <h2 className='text-[15px] font-semibold text-foreground'>
                  {t('accountPage.sectionSecurity')}
                </h2>
                <p className='mt-0.5 text-xs text-muted-foreground'>
                  {t('accountPage.sectionSecurityDesc')}
                </p>
              </div>

              <div className='divide-y divide-border/60 border-t border-border/60'>
                {/* Login Email */}
                <div className='flex flex-wrap items-center justify-between gap-4 px-6 py-4'>
                  <div className='min-w-0'>
                    <div className='text-compact font-medium text-foreground'>
                      {t('accountPage.loginEmail')}
                    </div>
                    <div className='mt-0.5 text-xs text-muted-foreground'>
                      {user?.email || t('account.notSet')}
                    </div>
                  </div>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    onClick={() => setEmailDialogOpen(true)}
                    className='h-8 shrink-0 rounded-full px-3.5 text-xs font-medium'
                  >
                    {t('accountPage.changeEmail')}
                  </Button>
                </div>

                {/* Login Password */}
                <div className='flex flex-wrap items-center justify-between gap-4 px-6 py-4'>
                  <div className='min-w-0'>
                    <div className='text-compact font-medium text-foreground'>
                      {t('accountPage.loginPassword')}
                    </div>
                    <div className='mt-0.5 text-xs text-muted-foreground'>
                      {hasPassword
                        ? t('accountPage.passwordSet')
                        : t('accountPage.passwordUnset')}
                    </div>
                  </div>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    onClick={() => setPasswordDialogOpen(true)}
                    className='h-8 shrink-0 rounded-full px-3.5 text-xs font-medium'
                  >
                    {hasPassword
                      ? t('account.changePassword')
                      : t('account.setPassword')}
                  </Button>
                </div>

                {/* Current Session */}
                <div className='flex flex-wrap items-center justify-between gap-4 px-6 py-4'>
                  <div className='min-w-0'>
                    <div className='text-compact font-medium text-foreground'>
                      {t('accountPage.currentSession')}
                    </div>
                    <div className='mt-0.5 text-xs text-muted-foreground'>
                      {lastLoginDate
                        ? t('accountPage.lastLoginAt', { time: lastLoginDate })
                        : t('accountPage.sessionActive')}
                    </div>
                  </div>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    onClick={handleLogout}
                    className='h-8 shrink-0 rounded-full px-3.5 text-xs font-medium hover:border-danger/40 hover:bg-danger-soft hover:text-danger-text'
                  >
                    {t('accountPage.logout')}
                  </Button>
                </div>
              </div>
            </section>
          </div>
        ) : activeTab === 'appearance' ? (
          /* Tab 2: 外观与偏好 */
          <section className='overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[var(--cast-card)]'>
            <div className='px-6 py-4'>
              <h2 className='text-[15px] font-semibold text-foreground'>
                {t('appearance.pageTitle')}
              </h2>
              <p className='mt-0.5 text-xs text-muted-foreground'>
                {t('appearance.pageDescription')}
              </p>
            </div>
            <div className='border-t border-border/60 px-6 py-2'>
              <AppearanceForm />
            </div>
          </section>
        ) : (
          /* Tab 3: 传输设置 */
          <section className='overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[var(--cast-card)]'>
            <div className='px-6 py-4'>
              <h2 className='text-[15px] font-semibold text-foreground'>
                {t('transfer.pageTitle')}
              </h2>
              <p className='mt-0.5 text-xs text-muted-foreground'>
                {t('transfer.pageDescription')}
              </p>
            </div>
            <div className='border-t border-border/60 px-6 py-2'>
              <TransferForm />
            </div>
          </section>
        )}
      </div>

      {/* Nickname Edit Dialog (single-layer) */}
      <Dialog open={nicknameOpen} onOpenChange={setNicknameOpen}>
        <DialogContent className='sm:max-w-[420px]'>
          <DialogHeader>
            <DialogTitle>{t('accountPage.changeNickname')}</DialogTitle>
            <DialogDescription>{t('profile.nicknameHint')}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveNickname} className='space-y-4 pt-2'>
            <div className='space-y-2'>
              <Label htmlFor='account-nickname-input'>
                {t('profile.nickname')}
              </Label>
              <Input
                id='account-nickname-input'
                value={nicknameDraft}
                onChange={(e) => setNicknameDraft(e.target.value)}
                placeholder={t('profile.nicknamePlaceholder')}
                maxLength={20}
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => setNicknameOpen(false)}
                disabled={isSavingNickname}
              >
                {t('account.cancel')}
              </Button>
              <Button type='submit' disabled={isSavingNickname}>
                {isSavingNickname && (
                  <Loader2 className='mr-2 size-4 animate-spin' />
                )}
                {isSavingNickname ? t('profile.saving') : t('roles.save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Email Change Dialog (single-layer) */}
      <Dialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
        <DialogContent className='sm:max-w-[460px]'>
          <DialogHeader>
            <DialogTitle>{t('accountPage.changeEmail')}</DialogTitle>
            <DialogDescription>
              {t('accountPage.dialogEmailDesc')}
            </DialogDescription>
          </DialogHeader>
          <EmailChangeForm
            onSuccess={() => setEmailDialogOpen(false)}
            onCancel={() => setEmailDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Password Change / Set Dialog (single-layer) */}
      <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <DialogContent className='sm:max-w-[460px]'>
          <DialogHeader>
            <DialogTitle>
              {hasPassword
                ? t('account.dialogChangePwdTitle')
                : t('account.dialogSetPwdTitle')}
            </DialogTitle>
            <DialogDescription>
              {hasPassword
                ? t('account.dialogChangePwdDesc')
                : t('account.dialogSetPwdDesc')}
            </DialogDescription>
          </DialogHeader>
          <PasswordChangeForm
            mode={hasPassword ? 'change' : 'set'}
            onSuccess={() => setPasswordDialogOpen(false)}
            onCancel={() => setPasswordDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
