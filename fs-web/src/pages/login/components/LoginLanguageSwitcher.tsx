import { useTranslation } from 'react-i18next'
import { getAppLang } from '@/i18n'
import { cn } from '@/lib/utils'

export function LoginLanguageSwitcher() {
  const { i18n } = useTranslation()
  const lang = getAppLang()

  return (
    <div className='flex items-center gap-2 text-xs text-muted-foreground'>
      <button
        type='button'
        onClick={() => void i18n.changeLanguage('zh')}
        className={cn(
          'transition-colors hover:text-foreground',
          lang === 'zh' && 'font-medium text-foreground'
        )}
      >
        中文
      </button>
      <span aria-hidden className='text-border'>
        |
      </span>
      <button
        type='button'
        onClick={() => void i18n.changeLanguage('en')}
        className={cn(
          'transition-colors hover:text-foreground',
          lang === 'en' && 'font-medium text-foreground'
        )}
      >
        English
      </button>
    </div>
  )
}
