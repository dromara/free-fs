import { useTranslation } from 'react-i18next'
import { Palette, UserCog, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import {
  useSettingsModal,
  type SettingsTab,
} from '@/contexts/settings-modal-context'
import { SettingsProfile } from './profile'
import { SettingsAppearance } from './appearance'

export function SettingsDialog() {
  const { t } = useTranslation('settings')
  const { open, setOpen, tab, setTab } = useSettingsModal()

  const activeTab: 'profile' | 'appearance' =
    tab === 'appearance' ? 'appearance' : 'profile'

  const tabs: {
    value: SettingsTab
    label: string
    icon: typeof UserCog
  }[] = [
    { value: 'profile', label: t('nav.profile'), icon: UserCog },
    { value: 'appearance', label: t('nav.preference'), icon: Palette },
  ]

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton={false}
        className='flex max-h-[84vh] w-[min(680px,calc(100%-32px))] max-w-none flex-col gap-0 overflow-hidden border border-border/80 bg-background p-0 shadow-[var(--shadow-dialog)] sm:max-w-none sm:rounded-2xl'
      >
        {/* 顶部标题 + 紧凑分段导航栏（去掉原先空旷的 220px 左侧栏） */}
        <div className='flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-card px-5 py-3.5'>
          <div className='flex items-center gap-4'>
            <DialogTitle className='text-[15px] font-semibold tracking-[-0.01em] text-foreground'>
              {t('dialog.title')}
            </DialogTitle>

            <div className='inline-flex h-8 items-center rounded-lg bg-muted/65 p-0.5'>
              {tabs.map((item) => {
                const Icon = item.icon
                const isActive = activeTab === item.value
                return (
                  <button
                    key={item.value}
                    type='button'
                    onClick={() => setTab(item.value)}
                    className={cn(
                      'inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className='size-3.5' strokeWidth={1.85} />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='size-8 shrink-0 text-muted-foreground hover:text-foreground'
            onClick={() => setOpen(false)}
            aria-label={t('dialog.closeAria')}
          >
            <X className='size-4' />
          </Button>
        </div>

        {/* 内容滚动区 */}
        <div className='min-h-0 flex-1 overflow-y-auto px-5 py-5'>
          {activeTab === 'appearance' ? (
            <SettingsAppearance />
          ) : (
            <SettingsProfile />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
