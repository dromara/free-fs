import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/contexts/auth-context'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { copyTextToClipboard } from '@/utils/copy-to-clipboard'
import { Button } from '@/components/ui/button'
import { ProfileForm } from './profile-form'
import { AccountSecuritySection } from './account-security-section'

export function SettingsProfile() {
  const { t } = useTranslation('settings')
  const { user } = useAuth()
  const [copiedUserId, setCopiedUserId] = useState(false)

  const handleCopyUserId = async () => {
    if (!user?.id) return
    try {
      await copyTextToClipboard(user.id.toString())
      setCopiedUserId(true)
      setTimeout(() => setCopiedUserId(false), 2000)
      toast.success(t('profile.copied'))
    } catch {
      toast.error(t('profile.copyFailed'))
    }
  }

  return (
    <div className='flex flex-col gap-5'>
      {/* 个人资料卡片 */}
      <section className='rounded-xl border border-border/75 bg-card p-5'>
        <div className='mb-4'>
          <h3 className='text-sm font-semibold text-foreground'>
            {t('profile.sectionAccount')}
          </h3>
          <p className='mt-0.5 text-xs text-muted-foreground'>
            {t('profile.pageDescription')}
          </p>
        </div>

        <ProfileForm />

        <div className='mt-5 flex items-center justify-between gap-4 border-t border-border/60 pt-4'>
          <span className='text-xs text-muted-foreground'>
            {t('profile.userIdLabel')}
          </span>
          <div className='flex items-center gap-1.5'>
            <code className='rounded-md bg-muted/60 px-2 py-0.5 font-mono text-xs text-foreground'>
              {user?.id || '-'}
            </code>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='size-7 shrink-0 text-muted-foreground hover:text-foreground'
              onClick={() => void handleCopyUserId()}
            >
              {copiedUserId ? (
                <Check className='size-3.5 text-success' />
              ) : (
                <Copy className='size-3.5' />
              )}
            </Button>
          </div>
        </div>
      </section>

      {/* 账号安全卡片 */}
      <section className='rounded-xl border border-border/75 bg-card p-5'>
        <h3 className='mb-1 text-sm font-semibold text-foreground'>
          {t('profile.sectionSecurity')}
        </h3>
        <AccountSecuritySection />
      </section>
    </div>
  )
}
