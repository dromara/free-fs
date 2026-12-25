import React from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { getAppLang, type AppLang } from '@/i18n'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Check } from 'lucide-react'
import { useSidebar } from '@/components/ui/sidebar'
import { LAYOUT_STORAGE_KEY } from '@/components/layout/app-layout'
import {
  COLOR_THEME_OPTIONS,
  useTheme,
  type ColorTheme,
} from '@/components/theme-provider'
import { cn } from '@/lib/utils'
import { SettingsBlock, SettingsRow } from '../components/settings-row'

type AppearanceFormValues = {
  theme: 'light' | 'dark'
  language: AppLang
  layout: 'default' | 'compact'
}

function getInitialLayout(): 'default' | 'compact' {
  if (typeof window === 'undefined') return 'default'
  return (
    localStorage.getItem(LAYOUT_STORAGE_KEY) === 'compact'
      ? 'compact'
      : 'default'
  ) as 'default' | 'compact'
}

export function AppearanceForm() {
  const { t } = useTranslation('settings')
  const { i18n } = useTranslation()
  const { theme, setTheme, colorTheme, setColorTheme } = useTheme()
  const { setOpen, open } = useSidebar()
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)

  const appearanceFormSchema = React.useMemo(
    () =>
      z.object({
        theme: z.enum(['light', 'dark'], {
          message: t('appearance.validation.theme'),
        }),
        language: z.enum(['zh', 'en'], {
          message: t('appearance.validation.language'),
        }),
        layout: z.enum(['default', 'compact'], {
          message: t('appearance.validation.layout'),
        }),
      }),
    [t]
  )

  const form = useForm<AppearanceFormValues>({
    resolver: zodResolver(appearanceFormSchema),
    defaultValues: {
      theme: (theme as 'light' | 'dark') || 'light',
      language: getAppLang(),
      layout: getInitialLayout(),
    },
  })

  // 语言从别处切换（如登录页）后同步到表单
  React.useEffect(() => {
    form.setValue('language', getAppLang())
  }, [i18n.language, form])

  // 监听主题变化，同步更新表单
  React.useEffect(() => {
    if (theme === 'light' || theme === 'dark') {
      form.setValue('theme', theme)
    }
  }, [theme, form])

  // 监听侧边栏状态变化，同步更新表单
  React.useEffect(() => {
    const currentLayout = open ? 'default' : 'compact'
    form.setValue('layout', currentLayout)
  }, [open, form])

  // 监听 localStorage 变化（跨标签页同步）
  React.useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === LAYOUT_STORAGE_KEY && e.newValue) {
        const newLayout = e.newValue === 'compact' ? 'compact' : 'default'
        form.setValue('layout', newLayout)
      }
    }

    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [form])

  const handleThemeChange = (nextTheme: 'light' | 'dark') => {
    setTheme(nextTheme, false)
    toast.success(t('appearance.themeUpdated'))
  }

  const handleColorThemeChange = (nextColorTheme: ColorTheme) => {
    if (nextColorTheme === colorTheme) return
    setColorTheme(nextColorTheme)
    toast.success(t('appearance.colorThemeUpdated'))
  }

  const handleLayoutChange = (layout: 'default' | 'compact') => {
    localStorage.setItem(LAYOUT_STORAGE_KEY, layout)
    setOpen(layout === 'default')
    toast.success(t('appearance.layoutUpdated'))
  }

  const handleLanguageChange = async (lang: AppLang) => {
    await i18n.changeLanguage(lang)
    // changeLanguage 完成后再用 i18n.t，否则 toast 仍是切换前的语言
    toast.success(
      i18n.t('appearance.languageUpdated', { ns: 'settings' })
    )
  }

  return (
    <Form {...form}>
      <div>
        <div className='divide-y divide-border'>
          <FormField
            control={form.control}
            name='language'
            render={({ field }) => (
              <FormItem className='space-y-0'>
                <SettingsRow
                  label={t('appearance.languageLabel')}
                  description={t('appearance.languageDescription')}
                >
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value)
                      void handleLanguageChange(value as AppLang)
                    }}
                  >
                    <FormControl>
                      <SelectTrigger className='h-11 w-fit max-w-full self-end bg-background'>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value='zh'>
                        {t('appearance.langZh')}
                      </SelectItem>
                      <SelectItem value='en'>
                        {t('appearance.langEn')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </SettingsRow>
                <FormMessage className='pt-1' />
              </FormItem>
            )}
          />

          {/* 配色风格多主题选择 */}
          <SettingsBlock
            label={t('appearance.colorThemeLabel')}
            description={t('appearance.colorThemeDescription')}
          >
            <div
              role='radiogroup'
              aria-label={t('appearance.colorThemeLabel')}
              className='grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-3'
            >
              {COLOR_THEME_OPTIONS.map((opt) => {
                const active = colorTheme === opt.id
                const swatch = isDark ? opt.swatchDark : opt.swatchLight
                const soft = isDark ? opt.softDark : opt.softLight
                const sidebarBg = isDark ? opt.sidebarDark : opt.sidebarLight
                const canvasBg = isDark ? '#111316' : '#ffffff'

                return (
                  <button
                    key={opt.id}
                    type='button'
                    role='radio'
                    aria-checked={active}
                    onClick={() => handleColorThemeChange(opt.id)}
                    className={cn(
                      'group relative flex flex-col overflow-hidden rounded-xl border-2 bg-card p-2.5 text-left transition-[border-color,box-shadow,transform] duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      active
                        ? 'border-primary shadow-[var(--cast-raised)]'
                        : 'border-border hover:border-[var(--stroke-strong)]'
                    )}
                  >
                    {/* 迷你真实界面色板预览 */}
                    <div
                      className='flex h-16 w-full overflow-hidden rounded-lg border border-black/5 dark:border-white/10'
                      style={{ backgroundColor: canvasBg }}
                    >
                      {/* 迷你侧栏 */}
                      <div
                        className='flex w-10 shrink-0 flex-col gap-1.5 p-1.5'
                        style={{ backgroundColor: sidebarBg }}
                      >
                        <div
                          className='h-2 w-full rounded-sm'
                          style={{ backgroundColor: soft }}
                        />
                        <div className='h-1.5 w-5 rounded-sm bg-black/10 dark:bg-white/15' />
                        <div className='h-1.5 w-6 rounded-sm bg-black/10 dark:bg-white/15' />
                      </div>
                      {/* 迷你画布 + 主按钮 + 文件夹 */}
                      <div className='flex flex-1 flex-col justify-between p-2'>
                        <div className='flex items-center justify-between'>
                          <div className='h-1.5 w-10 rounded-sm bg-black/15 dark:bg-white/20' />
                          <div
                            className='h-3 w-7 rounded'
                            style={{ backgroundColor: swatch }}
                          />
                        </div>
                        <div className='flex items-center gap-1.5'>
                          <span
                            className='h-4 w-5 rounded-[3px]'
                            style={{ backgroundColor: opt.folderLight }}
                          />
                          <span
                            className='h-4 w-5 rounded-[3px] opacity-75'
                            style={{ backgroundColor: opt.folderLight }}
                          />
                          <span className='h-4 w-4 rounded-[3px] bg-black/10 dark:bg-white/15' />
                        </div>
                      </div>
                    </div>

                    {/* 名称与副标 */}
                    <div className='mt-2.5 flex items-center justify-between gap-2 px-0.5'>
                      <div className='min-w-0'>
                        <div className='truncate text-compact font-medium text-foreground'>
                          {t(`appearance.colorThemes.${opt.id}.name`)}
                        </div>
                        <div className='truncate text-[11px] text-muted-foreground'>
                          {t(`appearance.colorThemes.${opt.id}.desc`)}
                        </div>
                      </div>
                      <span
                        className={cn(
                          'flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-transparent'
                        )}
                      >
                        {active ? <Check className='size-3' strokeWidth={2.5} /> : null}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </SettingsBlock>

          <FormField
            control={form.control}
            name='theme'
            render={({ field }) => (
              <FormItem className='space-y-0'>
                <SettingsBlock
                  label={t('appearance.themeLabel')}
                  description={t('appearance.themeDescription')}
                >
                  <RadioGroup
                    onValueChange={(value) => {
                      field.onChange(value)
                      handleThemeChange(value as 'light' | 'dark')
                    }}
                    value={field.value}
                    className='grid w-full max-w-2xl grid-cols-2 gap-4 sm:gap-6'
                  >
                    <FormItem>
                      <FormLabel className='cursor-pointer [&:has([data-state=checked])_.theme-card]:border-primary'>
                        <FormControl>
                          <RadioGroupItem value='light' className='sr-only' />
                        </FormControl>
                        <div className='space-y-2'>
                          <div className='theme-card h-32 items-center rounded-lg border-2 border-muted p-3 transition-colors hover:border-accent'>
                            <div className='flex h-full flex-col justify-center space-y-2 rounded-sm bg-[#f4f5f7] p-3'>
                              <div className='space-y-2 rounded-md border border-[#e3e6eb] bg-[#ffffff] p-3'>
                                <div className='h-2 w-28 rounded-sm bg-[#e3e6eb]' />
                                <div className='h-2 w-36 rounded-sm bg-[#eef0f3]' />
                              </div>
                            </div>
                          </div>
                          <span className='block w-full text-center font-normal'>
                            {t('appearance.light')}
                          </span>
                        </div>
                      </FormLabel>
                    </FormItem>
                    <FormItem>
                      <FormLabel className='cursor-pointer [&:has([data-state=checked])_.theme-card]:border-primary'>
                        <FormControl>
                          <RadioGroupItem value='dark' className='sr-only' />
                        </FormControl>
                        <div className='space-y-2'>
                          <div className='theme-card h-32 items-center rounded-lg border-2 border-muted bg-popover p-3 transition-colors hover:bg-accent hover:text-accent-foreground'>
                            <div className='flex h-full flex-col justify-center space-y-2 rounded-sm bg-[#101215] p-3'>
                              <div className='space-y-2 rounded-md border border-[#2b3038] bg-[#1b1e24] p-3'>
                                <div className='h-2 w-28 rounded-sm bg-[#3b414c]' />
                                <div className='h-2 w-36 rounded-sm bg-[#2b3038]' />
                              </div>
                            </div>
                          </div>
                          <span className='block w-full text-center font-normal'>
                            {t('appearance.dark')}
                          </span>
                        </div>
                      </FormLabel>
                    </FormItem>
                  </RadioGroup>
                </SettingsBlock>
                <FormMessage className='pt-2 pb-1' />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name='layout'
            render={({ field }) => (
              <FormItem className='space-y-0'>
                <SettingsBlock
                  label={t('appearance.layoutLabel')}
                  description={t('appearance.layoutDescription')}
                >
                  <RadioGroup
                    onValueChange={(value) => {
                      field.onChange(value)
                      handleLayoutChange(value as 'default' | 'compact')
                    }}
                    value={field.value}
                    className='grid w-full max-w-2xl grid-cols-2 gap-4 sm:gap-6'
                  >
                    <FormItem>
                      <FormLabel className='cursor-pointer [&:has([data-state=checked])_.layout-card]:border-primary'>
                        <FormControl>
                          <RadioGroupItem value='default' className='sr-only' />
                        </FormControl>
                        <div className='space-y-2'>
                          <div className='layout-card items-center overflow-hidden rounded-lg border-2 border-muted transition-colors hover:border-accent'>
                            <div className='flex h-32 gap-3 bg-muted/30 p-4'>
                              {/* 侧边栏 - 深色 */}
                              <div className='flex w-16 flex-col gap-2 rounded-md bg-foreground/80 p-2.5'>
                                <div className='flex items-center gap-1'>
                                  <div className='h-3 w-3 rounded-full bg-background' />
                                  <div className='h-1 flex-1 rounded bg-background/80' />
                                </div>
                                <div className='h-1.5 w-full rounded bg-background/60' />
                                <div className='h-1.5 w-full rounded bg-background/60' />
                                <div className='h-1.5 w-full rounded bg-background/60' />
                              </div>
                              {/* 主内容区 */}
                              <div className='flex flex-1 gap-3'>
                                {/* 左侧内容 */}
                                <div className='flex-1 space-y-2'>
                                  <div className='h-2 w-full rounded bg-foreground/70' />
                                  <div className='h-1.5 w-2/3 rounded bg-foreground/40' />
                                  <div className='h-1.5 w-1/2 rounded bg-foreground/40' />
                                  <div className='mt-3 h-10 w-full rounded bg-foreground/30' />
                                  {/* 柱状图 */}
                                  <div className='flex h-6 items-end gap-1'>
                                    <div className='h-3 w-2.5 rounded-sm bg-foreground/40' />
                                    <div className='h-4 w-2.5 rounded-sm bg-foreground/40' />
                                    <div className='h-5 w-2.5 rounded-sm bg-foreground/40' />
                                    <div className='h-6 w-2.5 rounded-sm bg-foreground/40' />
                                  </div>
                                </div>
                                {/* 右侧圆形图表 */}
                                <div className='flex w-16 items-center justify-center'>
                                  <div className='relative h-14 w-14'>
                                    <div className='absolute inset-0 rounded-full bg-foreground/50' />
                                    <div
                                      className='absolute inset-0 rounded-full bg-foreground/70'
                                      style={{
                                        clipPath:
                                          'polygon(50% 50%, 50% 0%, 100% 0%, 100% 100%, 50% 100%)',
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                          <span className='block w-full text-center font-normal'>
                            {t('appearance.layoutDefault')}
                          </span>
                        </div>
                      </FormLabel>
                    </FormItem>
                    <FormItem>
                      <FormLabel className='cursor-pointer [&:has([data-state=checked])_.layout-card]:border-primary'>
                        <FormControl>
                          <RadioGroupItem value='compact' className='sr-only' />
                        </FormControl>
                        <div className='space-y-2'>
                          <div className='layout-card items-center overflow-hidden rounded-lg border-2 border-muted transition-colors hover:border-accent'>
                            <div className='flex h-32 gap-3 bg-muted/30 p-4'>
                              {/* 紧凑侧边栏 - 浅色 */}
                              <div className='flex w-8 flex-col items-center gap-2 rounded-md bg-foreground/20 p-1.5'>
                                <div className='h-3 w-3 rounded-full bg-foreground/50' />
                                <div className='h-2 w-2 rounded-full bg-foreground/30' />
                                <div className='h-2 w-2 rounded-full bg-foreground/30' />
                                <div className='h-2 w-2 rounded-full bg-foreground/30' />
                                <div className='h-2 w-2 rounded-full bg-foreground/30' />
                              </div>
                              {/* 主内容区 */}
                              <div className='flex flex-1 gap-3'>
                                {/* 左侧内容 */}
                                <div className='flex-1 space-y-2'>
                                  <div className='h-2 w-full rounded bg-foreground/40' />
                                  <div className='h-1.5 w-2/3 rounded bg-foreground/25' />
                                  <div className='h-1.5 w-1/2 rounded bg-foreground/25' />
                                  <div className='mt-3 h-10 w-full rounded bg-foreground/20' />
                                  {/* 柱状图 */}
                                  <div className='flex h-6 items-end gap-1'>
                                    <div className='h-3 w-2.5 rounded-sm bg-foreground/30' />
                                    <div className='h-4 w-2.5 rounded-sm bg-foreground/30' />
                                    <div className='h-5 w-2.5 rounded-sm bg-foreground/30' />
                                    <div className='h-6 w-2.5 rounded-sm bg-foreground/30' />
                                  </div>
                                </div>
                                {/* 右侧圆形图表 */}
                                <div className='flex w-16 items-center justify-center'>
                                  <div className='relative h-14 w-14'>
                                    <div className='absolute inset-0 rounded-full bg-foreground/30' />
                                    <div
                                      className='absolute inset-0 rounded-full bg-foreground/50'
                                      style={{
                                        clipPath:
                                          'polygon(50% 50%, 50% 0%, 100% 0%, 100% 100%, 50% 100%)',
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                          <span className='block w-full text-center font-normal'>
                            {t('appearance.layoutCompact')}
                          </span>
                        </div>
                      </FormLabel>
                    </FormItem>
                  </RadioGroup>
                </SettingsBlock>
                <FormMessage className='pt-2 pb-1' />
              </FormItem>
            )}
          />
        </div>
      </div>
    </Form>
  )
}
